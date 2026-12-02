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
/* Adhésion de date à date (remplace l'ancienne adhésion par année civile) */
[["adhesion_debut", "TEXT"], ["adhesion_fin", "TEXT"]].forEach(([nom, type]) => {
  if (colonnes.indexOf(nom) < 0) {
    db.exec("ALTER TABLE utilisateurs ADD COLUMN " + nom + " " + type);
    if (nom === "adhesion_fin") db.exec("UPDATE utilisateurs SET adhesion_fin = adhesion_annee || '-12-31' WHERE adhesion = 'active' AND adhesion_annee IS NOT NULL");
  }
});

/* Pseudo, secteurs d'activité et choix de ce qui est visible dans l'annuaire */
[["pseudo", "TEXT NOT NULL DEFAULT ''"], ["secteurs", "TEXT NOT NULL DEFAULT '[]'"], ["affichage", "TEXT NOT NULL DEFAULT ''"]]
  .forEach(([nom, type]) => { if (colonnes.indexOf(nom) < 0) db.exec("ALTER TABLE utilisateurs ADD COLUMN " + nom + " " + type); });
db.exec(`
  CREATE TABLE IF NOT EXISTS secteurs (id INTEGER PRIMARY KEY, nom TEXT NOT NULL UNIQUE COLLATE NOCASE);
  -- Achats et participations : reçus de HelloAsso (notification) ou saisis par le bureau
  CREATE TABLE IF NOT EXISTS achats (
    id INTEGER PRIMARY KEY,
    utilisateur_id INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    email TEXT NOT NULL COLLATE NOCASE,
    evenement TEXT NOT NULL DEFAULT '',          -- identifiant de l'événement (js/events.js), vide pour une cotisation
    type TEXT NOT NULL DEFAULT 'billet' CHECK (type IN ('billet','adhesion','autre')),
    libelle TEXT NOT NULL DEFAULT '', montant REAL NOT NULL DEFAULT 0,
    date TEXT NOT NULL DEFAULT (date('now')),
    source TEXT NOT NULL DEFAULT 'manuel', reference TEXT UNIQUE,
    presence TEXT NOT NULL DEFAULT 'inscrite' CHECK (presence IN ('inscrite','presente','absente'))
  );
  CREATE TABLE IF NOT EXISTS avis (
    id INTEGER PRIMARY KEY,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    evenement TEXT NOT NULL, note INTEGER NOT NULL CHECK (note BETWEEN 1 AND 5),
    commentaire TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'publie' CHECK (statut IN ('publie','masque')),
    cree_le TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (utilisateur_id, evenement)
  );
  CREATE TABLE IF NOT EXISTS evenements_partenaires (
    id INTEGER PRIMARY KEY,
    partenaire_id INTEGER NOT NULL REFERENCES partenaires(id) ON DELETE CASCADE,
    titre TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    debut TEXT NOT NULL, fin TEXT NOT NULL DEFAULT '', lieu TEXT NOT NULL DEFAULT '',
    tarif TEXT NOT NULL DEFAULT '', lien TEXT NOT NULL DEFAULT '',
    statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','publie','refuse')),
    cree_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
if (!db.prepare("SELECT COUNT(*) n FROM secteurs").get().n) {
  ["Art et artisanat", "Beauté et bien-être", "Commerce", "Communication et digital", "Conseil et services aux entreprises", "Éducation et formation",
   "Événementiel et tourisme", "Finance et assurance", "Immobilier", "Mode et couture", "Restauration et alimentation", "Santé", "Autre"]
    .forEach((n) => db.prepare("INSERT INTO secteurs (nom) VALUES (?)").run(n));
}

/* Dons ponctuels (HelloAsso ou saisis par le bureau) et tarif payé pour chaque billet */
db.exec(`
  CREATE TABLE IF NOT EXISTS dons (
    id INTEGER PRIMARY KEY,
    utilisateur_id INTEGER REFERENCES utilisateurs(id) ON DELETE SET NULL,
    email TEXT NOT NULL COLLATE NOCASE, montant REAL NOT NULL DEFAULT 0,
    date TEXT NOT NULL DEFAULT (date('now')), source TEXT NOT NULL DEFAULT 'manuel', reference TEXT UNIQUE
  );
`);
if (db.prepare("PRAGMA table_info(achats)").all().every((c) => c.name !== "tarif")) db.exec("ALTER TABLE achats ADD COLUMN tarif TEXT NOT NULL DEFAULT ''"); // 'adherente', 'normal' ou '' (inconnu)

/* QR codes : un jeton secret (impossible à deviner) par carte d'adhérente et par billet */
if (colonnes.indexOf("carte_jeton") < 0) db.exec("ALTER TABLE utilisateurs ADD COLUMN carte_jeton TEXT");
if (db.prepare("PRAGMA table_info(achats)").all().every((c) => c.name !== "jeton")) db.exec("ALTER TABLE achats ADD COLUMN jeton TEXT");
db.exec(`
  UPDATE utilisateurs SET carte_jeton = lower(hex(randomblob(16))) WHERE carte_jeton IS NULL;
  UPDATE achats SET jeton = lower(hex(randomblob(16))) WHERE jeton IS NULL;
  CREATE UNIQUE INDEX IF NOT EXISTS idx_carte_jeton ON utilisateurs(carte_jeton);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_achat_jeton ON achats(jeton);
  CREATE TRIGGER IF NOT EXISTS carte_jeton_auto AFTER INSERT ON utilisateurs WHEN NEW.carte_jeton IS NULL
    BEGIN UPDATE utilisateurs SET carte_jeton = lower(hex(randomblob(16))) WHERE id = NEW.id; END;
  CREATE TRIGGER IF NOT EXISTS achat_jeton_auto AFTER INSERT ON achats WHEN NEW.jeton IS NULL
    BEGIN UPDATE achats SET jeton = lower(hex(randomblob(16))) WHERE id = NEW.id; END;
`);
/* Ce qu'une adhérente montre dans l'annuaire (par défaut : prénom et nom, entreprise, secteurs, ville, présentation, liens, e-mail) */
const AFFICHAGE_DEFAUT = { nom: "complet", email: true, telephone: false, entreprise: true, secteurs: true, ville: true, presentation: true, site: true, instagram: true };
const affichageDe = (u) => { let a = {}; try { a = JSON.parse(u.affichage || "{}") || {}; } catch (e) {} return Object.assign({}, AFFICHAGE_DEFAUT, a); };
const secteursDe = (u) => { try { const s = JSON.parse(u.secteurs || "[]"); return Array.isArray(s) ? s.filter(Number.isInteger) : []; } catch (e) { return []; } };
const nomAffiche = (u, a) => a.nom === "pseudo" && u.pseudo ? u.pseudo : a.nom === "prenom" ? u.prenom : (u.prenom + " " + u.nom).trim();

/* Les événements de l'association sont décrits dans js/events.js : le serveur les relit quand le fichier change */
const vm = require("node:vm");
let cacheEv = { t: 0, liste: [] };
const evenementsSite = () => {
  const f = path.join(ROOT, "js", "events.js");
  try {
    const t = fs.statSync(f).mtimeMs;
    if (t !== cacheEv.t) { const ctx = { window: {} }; vm.runInNewContext(fs.readFileSync(f, "utf8"), ctx, { timeout: 1000 }); cacheEv = { t, liste: ctx.window.WB_EVENTS || [] }; }
  } catch (e) { console.error("Lecture de js/events.js impossible :", e.message); }
  return cacheEv.liste;
};
const evenementSite = (id) => evenementsSite().find((e) => e.id === id);
const finEvenement = (e) => new Date((e.fin || e.debut) + ":00-04:00"); // heure de Guadeloupe
const estPasse = (e) => finEvenement(e) < new Date();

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
/* Adhésion valable un an de date à date : du 20 avril 2027 au 20 avril 2028 inclus */
const aujourdhui = () => new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 10); // date du jour en Guadeloupe
const plusUnAn = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10); };
const dateOk = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s + "T12:00:00Z"));
const adhesionActive = (u) => !!u && (u.role === "admin" || (u.adhesion === "active" && !!u.adhesion_fin && u.adhesion_fin >= aujourdhui()));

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
const MAX = { connexion: 10, inscription: 40, mail: 5 };
const limiter = (req, type) => { if (compteur(req, type).n >= MAX[type]) throw new Erreur(429, "Trop de tentatives. Réessayez dans quelques minutes."); };
const echec = (req, type) => { compteur(req, type).n++; };
setInterval(() => { const lim = Date.now() - 15 * 6e4; essais.forEach((e, ip) => { if (e.t < lim) essais.delete(ip); }); }, 6e5).unref();

/* ---------- Mise en forme des réponses ---------- */
const profil = (u) => {
  if (!u) return null;
  const p = { id: u.id, email: u.email, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, entreprise: u.entreprise,
    adhesion: u.adhesion, formule: u.formule, adhesionDebut: u.adhesion_debut || null, adhesionFin: u.adhesion_fin || null, adhesionActive: adhesionActive(u),
    annuaire: !!u.annuaire, activite: u.activite, presentation: u.presentation, ville: u.ville, site: u.site, instagram: u.instagram,
    pseudo: u.pseudo || "", secteurs: secteursDe(u), affichage: affichageDe(u), emailConfirme: !!u.email_confirme,
    carteJeton: u.role === "adherente" ? (db.prepare("SELECT carte_jeton FROM utilisateurs WHERE id = ?").get(u.id) || {}).carte_jeton : null };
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

/* ---------- Confirmation de l'adresse e-mail ----------
   Indispensable avant de rattacher des achats : sinon n'importe qui pourrait créer un compte
   avec l'adresse d'une autre personne et récupérer son historique ou son adhésion.
   Envoi par SMTP (ex. boîte OVH : SMTP_HOST=ssl0.ovh.net, SMTP_PORT=465). Sans SMTP configuré,
   le lien est écrit dans le journal du serveur et le bureau peut confirmer l'adresse à la main. */
[["email_confirme", "INTEGER NOT NULL DEFAULT 0"], ["jeton_confirmation", "TEXT"]]
  .forEach(([nom, type]) => { if (colonnes.indexOf(nom) < 0) db.exec("ALTER TABLE utilisateurs ADD COLUMN " + nom + " " + type); });
db.prepare("UPDATE utilisateurs SET email_confirme = 1 WHERE role = 'admin'").run();
const tls = require("node:tls");
const sansRetour = (s) => String(s).replace(/[\r\n]+/g, " ");
const envoyerMail = (a, sujet, texte) => new Promise((ok, ko) => {
  const H = process.env.SMTP_HOST;
  if (!H) { console.log("[e-mail non envoyé, SMTP non configuré] à " + a + " : " + sujet + "\n" + texte); return ok(false); }
  const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
  const de = process.env.SMTP_FROM || process.env.SMTP_USER;
  const message = ["From: Women Business <" + sansRetour(de) + ">", "To: <" + sansRetour(a) + ">", "Subject: =?UTF-8?B?" + b64(sansRetour(sujet)) + "?=",
    "Date: " + new Date().toUTCString(), "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "",
    b64(texte).replace(/.{76}/g, "$&\r\n"), "."].join("\r\n");
  const etapes = ["EHLO womenbusiness", "AUTH LOGIN", b64(process.env.SMTP_USER || ""), b64(process.env.SMTP_PASS || ""),
    "MAIL FROM:<" + sansRetour(de) + ">", "RCPT TO:<" + sansRetour(a) + ">", "DATA", message, "QUIT"];
  const s = tls.connect({ host: H, port: Number(process.env.SMTP_PORT || 465), servername: H });
  let i = 0, tampon = "";
  s.setTimeout(15000, () => { s.destroy(); ko(new Error("Le serveur d'e-mail ne répond pas.")); });
  s.on("error", ko);
  s.on("data", (d) => {
    tampon += d.toString("utf8");
    const lignes = tampon.split("\r\n"), derniere = lignes[lignes.length - 2];
    if (!derniere || !/^\d{3} /.test(derniere)) return; // réponse pas encore complète
    tampon = "";
    if (Number(derniere.slice(0, 3)) >= 400) { s.end(); return ko(new Error("Envoi refusé : " + derniere)); }
    if (i < etapes.length) s.write(etapes[i++] + "\r\n"); else { s.end(); ok(true); }
  });
});
const SITE_URL = (process.env.SITE_URL || "http://localhost:" + PORT).replace(/\/$/, "");
const demanderConfirmation = (uid, email, prenom) => {
  const jeton = crypto.randomBytes(24).toString("hex");
  db.prepare("UPDATE utilisateurs SET email_confirme = 0, jeton_confirmation = ? WHERE id = ?").run(jeton, uid);
  envoyerMail(email, "Confirmez votre adresse e-mail · Women Business",
    "Bonjour " + (prenom || "") + ",\n\nPour confirmer votre adresse et retrouver vos billets et votre adhésion dans votre espace, cliquez sur ce lien :\n" +
    SITE_URL + "/api/confirmer?jeton=" + jeton + "\n\nSi vous n'avez pas créé de compte sur le site Women Business, ignorez ce message.\n\nL'équipe Women Business")
    .catch((e) => console.error("E-mail de confirmation non envoyé à " + email + " :", e.message));
};

/* Achats faits avec la même adresse e-mail (avant ou après la création du compte) : on les rattache,
   seulement si l'adresse est confirmée, et une cotisation payée cette année active l'adhésion. */
const rattacherAchats = (uid) => {
  const v = db.prepare("SELECT email, email_confirme FROM utilisateurs WHERE id = ?").get(uid);
  if (!v || !v.email_confirme) return;
  const email = v.email;
  db.prepare("UPDATE achats SET utilisateur_id = ? WHERE utilisateur_id IS NULL AND email = ?").run(uid, email);
  db.prepare("UPDATE dons SET utilisateur_id = ? WHERE utilisateur_id IS NULL AND email = ?").run(uid, email);
  appliquerCotisations(uid);
};
/* Chaque cotisation vaut un an à partir de sa date de paiement ; payée avant la fin de la période
   en cours, elle la prolonge d'un an (pas de jours perdus en renouvelant en avance). */
const appliquerCotisations = (uid) => {
  let debut = null, fin = null;
  db.prepare("SELECT date FROM achats WHERE utilisateur_id = ? AND type = 'adhesion' ORDER BY date").all(uid).forEach((a) => {
    const d = a.date.slice(0, 10);
    if (fin && d <= fin) fin = plusUnAn(fin); else { debut = d; fin = plusUnAn(d); }
  });
  const v = db.prepare("SELECT adhesion, adhesion_fin, role FROM utilisateurs WHERE id = ?").get(uid);
  if (!fin || !v || v.role !== "adherente" || fin < aujourdhui()) return;
  if (v.adhesion === "active" && v.adhesion_fin && v.adhesion_fin >= fin) return; // le bureau a déjà mis une date plus lointaine
  db.prepare("UPDATE utilisateurs SET adhesion = 'active', adhesion_debut = ?, adhesion_fin = ? WHERE id = ?").run(debut, fin, uid);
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
  demanderConfirmation(r.lastInsertRowid, email, txt(b.prenom, 80));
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
  let fiche = null;
  if (liensFiche) {
    const existants = db.prepare("SELECT id FROM secteurs").all().map((s) => s.id);
    const a = b.affichage || {}, affichage = {};
    Object.keys(AFFICHAGE_DEFAUT).forEach((k) => { affichage[k] = k === "nom" ? (["complet", "prenom", "pseudo"].indexOf(a.nom) > -1 ? a.nom : "complet") : a[k] === true; });
    fiche = { consent: b.annuaire === true ? 1 : 0, affichage, pseudo: txt(b.pseudo, 40),
      secteurs: (Array.isArray(b.secteurs) ? b.secteurs : []).map(Number).filter((id) => existants.indexOf(id) > -1).slice(0, 5) };
    if (affichage.nom === "pseudo" && !fiche.pseudo) throw new Erreur(400, "Choisissez un pseudo pour l'afficher dans l'annuaire.");
    if (fiche.pseudo && db.prepare("SELECT id FROM utilisateurs WHERE pseudo = ? COLLATE NOCASE AND id <> ?").get(fiche.pseudo, u.id)) throw new Erreur(409, "Ce pseudo est déjà pris.");
  }
  db.prepare("UPDATE utilisateurs SET prenom = ?, nom = ?, email = ?, telephone = ?, entreprise = ? WHERE id = ?")
    .run(txt(b.prenom, 80), txt(b.nom, 80), email, txt(b.telephone, 30), txt(b.entreprise, 120), u.id);
  /* Fiche annuaire : publiée seulement avec le consentement explicite de l'adhérente */
  if (liensFiche) {
    const { consent, secteurs, affichage, pseudo } = fiche;
    db.prepare("UPDATE utilisateurs SET pseudo = ?, secteurs = ?, affichage = ?, activite = ?, presentation = ?, ville = ?, site = ?, instagram = ?, annuaire_le = CASE WHEN ? = 1 AND annuaire = 0 THEN datetime('now') WHEN ? = 0 THEN NULL ELSE annuaire_le END, annuaire = ? WHERE id = ?")
      .run(pseudo, JSON.stringify(secteurs), JSON.stringify(affichage), txt(b.activite, 80), txt(b.presentation, 600), txt(b.ville, 80), liensFiche[0], liensFiche[1], consent, consent, consent, u.id);
  }
  if (b.mdp) {
    if (String(b.mdp).length < 8) throw new Erreur(400, "Le mot de passe doit faire au moins 8 caractères.");
    db.prepare("UPDATE utilisateurs SET mdp = ? WHERE id = ?").run(hashMdp(String(b.mdp)), u.id);
  }
  if (email !== u.email) demanderConfirmation(u.id, email, u.prenom);
  return { utilisateur: profil(db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(u.id)) };
});

route("POST", "/api/moi/adhesion", (req, b, u) => {
  exiger(u, "adherente");
  if (!adhesionActive(u)) db.prepare("UPDATE utilisateurs SET adhesion = 'demande', formule = ? WHERE id = ?").run(txt(b.formule, 80), u.id);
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
    utilisateurs: db.prepare("SELECT id, email, role, prenom, nom, telephone, entreprise, adhesion, formule, adhesion_debut AS adhesionDebut, adhesion_fin AS adhesionFin, annuaire, email_confirme AS emailConfirme, cree_le AS creeLe FROM utilisateurs ORDER BY cree_le DESC").all(),
    evenementsPartenaires: db.prepare("SELECT e.*, p.nom AS partenaire FROM evenements_partenaires e JOIN partenaires p ON p.id = e.partenaire_id ORDER BY e.statut = 'en_attente' DESC, e.debut DESC").all(),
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
  /* Activation : un an à partir d'aujourd'hui (ou de la date de début indiquée) ; le bureau peut aussi corriger la date de fin */
  let debut = cible.adhesion_debut, fin = cible.adhesion_fin;
  if (b.adhesionDebut !== undefined && !dateOk(b.adhesionDebut)) throw new Erreur(400, "Date de début invalide.");
  if (b.adhesionFin !== undefined && !dateOk(b.adhesionFin)) throw new Erreur(400, "Date de fin invalide.");
  if (adhesion === "active") {
    if (dateOk(b.adhesionDebut)) { debut = b.adhesionDebut; fin = plusUnAn(debut); }
    else if (cible.adhesion !== "active" || !fin || fin < aujourdhui()) { debut = aujourdhui(); fin = plusUnAn(debut); }
    if (dateOk(b.adhesionFin)) fin = b.adhesionFin;
    if (debut && fin < debut) throw new Erreur(400, "La fin doit être après le début.");
  }
  db.prepare("UPDATE utilisateurs SET adhesion = ?, adhesion_debut = ?, adhesion_fin = ? WHERE id = ?").run(adhesion, debut, fin, cible.id);
  /* le bureau peut confirmer une adresse à la main (si elle connaît la personne, ou sans envoi d'e-mails configuré) */
  if (b.emailConfirme === true && !cible.email_confirme) {
    db.prepare("UPDATE utilisateurs SET email_confirme = 1, jeton_confirmation = NULL WHERE id = ?").run(cible.id);
    rattacherAchats(cible.id);
  }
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

/* Confirmation de l'adresse e-mail (lien reçu par e-mail) */
route("GET", "/api/confirmer", (req, b, u, res) => {
  const jeton = new URL(req.url, "http://x").searchParams.get("jeton") || "";
  const v = /^[a-f0-9]{48}$/.test(jeton) && db.prepare("SELECT id FROM utilisateurs WHERE jeton_confirmation = ?").get(jeton);
  if (v) { db.prepare("UPDATE utilisateurs SET email_confirme = 1, jeton_confirmation = NULL WHERE id = ?").run(v.id); rattacherAchats(v.id); }
  res.writeHead(302, { Location: "/espace.html?confirmation=" + (v ? "ok" : "invalide") + "#achats" });
  res.end();
});
route("POST", "/api/moi/confirmation", (req, b, u) => {
  exiger(u);
  if (u.email_confirme) return { ok: true, dejaConfirme: true };
  limiter(req, "mail"); echec(req, "mail");
  demanderConfirmation(u.id, u.email, u.prenom);
  return { ok: true, envoye: !!process.env.SMTP_HOST };
});

/* Secteurs d'activité (liste gérée par le bureau) */
route("GET", "/api/secteurs", () => ({ secteurs: db.prepare("SELECT id, nom FROM secteurs ORDER BY nom COLLATE NOCASE").all() }));
route("POST", "/api/admin/secteurs", (req, b, u) => {
  exiger(u, "admin");
  const nom = txt(b.nom, 60);
  if (!nom) throw new Erreur(400, "Indiquez le nom du secteur.");
  if (db.prepare("SELECT id FROM secteurs WHERE nom = ?").get(nom)) throw new Erreur(409, "Ce secteur existe déjà.");
  return { secteur: db.prepare("SELECT * FROM secteurs WHERE id = ?").get(db.prepare("INSERT INTO secteurs (nom) VALUES (?)").run(nom).lastInsertRowid) };
});
route("PUT", "/api/admin/secteurs/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  const nom = txt(b.nom, 60);
  if (!nom) throw new Erreur(400, "Indiquez le nom du secteur.");
  if (db.prepare("SELECT id FROM secteurs WHERE nom = ? AND id <> ?").get(nom, Number(p.id))) throw new Erreur(409, "Ce secteur existe déjà.");
  db.prepare("UPDATE secteurs SET nom = ? WHERE id = ?").run(nom, Number(p.id));
  return { ok: true };
});
route("DELETE", "/api/admin/secteurs/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  const id = Number(p.id);
  db.prepare("DELETE FROM secteurs WHERE id = ?").run(id);
  /* on le retire aussi des fiches qui l'avaient choisi */
  db.prepare("SELECT id, secteurs FROM utilisateurs WHERE secteurs LIKE ?").all("%" + id + "%").forEach((v) => {
    db.prepare("UPDATE utilisateurs SET secteurs = ? WHERE id = ?").run(JSON.stringify(secteursDe(v).filter((s) => s !== id)), v.id);
  });
  return { ok: true };
});

/* Annuaire des adhérentes : seulement celles qui y ont consenti, et seulement ce qu'elles ont choisi de montrer */
route("GET", "/api/annuaire", (req, b, u) => {
  exiger(u);
  if (!adhesionActive(u)) return { acces: false, membres: [] };
  const noms = {}; db.prepare("SELECT id, nom FROM secteurs").all().forEach((s) => { noms[s.id] = s.nom; });
  const membres = db.prepare("SELECT * FROM utilisateurs WHERE role = 'adherente' AND annuaire = 1 AND adhesion = 'active' AND adhesion_fin >= ?").all(aujourdhui())
    .map((m) => {
      const a = affichageDe(m), f = { id: m.id, nom: nomAffiche(m, a), pseudo: a.nom === "pseudo" };
      if (a.email) f.email = m.email;
      if (a.telephone && m.telephone) f.telephone = m.telephone;
      if (a.entreprise) { f.entreprise = m.entreprise; f.activite = m.activite; }
      if (a.secteurs) f.secteurs = secteursDe(m).filter((s) => noms[s]).map((s) => ({ id: s, nom: noms[s] }));
      ["ville", "presentation", "site", "instagram"].forEach((k) => { if (a[k] && m[k]) f[k] = m[k]; });
      return f;
    }).sort((x, y) => x.nom.localeCompare(y.nom, "fr"));
  return { acces: true, membres };
});

/* ---------- Achats, participations et avis ---------- */
const achatsDe = (uid) => db.prepare("SELECT id, evenement, type, libelle, montant, date, presence, tarif, CASE WHEN type = 'billet' THEN jeton END AS jeton FROM achats WHERE utilisateur_id = ? ORDER BY date DESC, id DESC").all(uid);

/* ---------- QR codes : vérification publique et pointage à l'entrée ---------- */
const nomCourt = (u) => (u.prenom || "") + (u.nom ? " " + u.nom.charAt(0).toUpperCase() + "." : ""); // « Léa T. » : le minimum pour reconnaître la personne
const jetonOk = (j) => /^[a-f0-9]{32}$/.test(j || "");
/* Ce que voit un partenaire (ou n'importe qui) qui scanne une carte ou un billet */
route("GET", "/api/verifier", (req) => {
  const q = new URL(req.url, "http://x").searchParams, c = q.get("c"), bj = q.get("b");
  if (jetonOk(c)) {
    const u = db.prepare("SELECT * FROM utilisateurs WHERE carte_jeton = ? AND role = 'adherente'").get(c);
    if (!u) return { type: "carte", trouve: false };
    return { type: "carte", trouve: true, nom: nomCourt(u), valide: adhesionActive(u), fin: u.adhesion_fin || null };
  }
  if (jetonOk(bj)) {
    const a = db.prepare("SELECT a.*, u.prenom, u.nom FROM achats a LEFT JOIN utilisateurs u ON u.id = a.utilisateur_id WHERE a.jeton = ? AND a.type = 'billet'").get(bj);
    if (!a) return { type: "billet", trouve: false };
    const e = evenementSite(a.evenement);
    return { type: "billet", trouve: true, nom: a.prenom ? nomCourt(a) : "", evenement: a.evenement, titre: e ? e.titre : a.libelle, debut: e ? e.debut : null, passe: e ? estPasse(e) : false, presence: a.presence };
  }
  throw new Erreur(400, "QR code non reconnu.");
});
/* Une carte perdue ou partagée : l'adhérente en génère une nouvelle, l'ancienne ne marche plus */
route("POST", "/api/moi/carte", (req, b, u) => {
  exiger(u, "adherente");
  db.prepare("UPDATE utilisateurs SET carte_jeton = lower(hex(randomblob(16))) WHERE id = ?").run(u.id);
  return { carteJeton: db.prepare("SELECT carte_jeton FROM utilisateurs WHERE id = ?").get(u.id).carte_jeton };
});
/* Pointage à l'entrée (bureau) : le billet scanné passe en « présente » */
route("POST", "/api/admin/pointage", (req, b, u) => {
  exiger(u, "admin");
  const j = txt(b.jeton, 64).toLowerCase();
  const a = jetonOk(j) && db.prepare("SELECT a.*, u.prenom, u.nom FROM achats a LEFT JOIN utilisateurs u ON u.id = a.utilisateur_id WHERE a.jeton = ? AND a.type = 'billet'").get(j);
  if (!a) throw new Erreur(404, "Billet introuvable.");
  if (b.evenement && a.evenement !== b.evenement) {
    const e = evenementSite(a.evenement);
    return { ok: false, mauvaisEvenement: true, nom: a.prenom ? a.prenom + " " + a.nom : a.email, titre: e ? e.titre : a.libelle };
  }
  const deja = a.presence === "presente";
  if (!deja) db.prepare("UPDATE achats SET presence = 'presente' WHERE id = ?").run(a.id);
  /* Contrôle du tarif : billet payé au tarif adhérente par quelqu'un qui n'a pas d'adhésion active
     (lien du tarif adhérente transmis à une non-adhérente, ou adhésion terminée) */
  const acheteuse = a.utilisateur_id ? db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(a.utilisateur_id) : null;
  const alerteTarif = a.tarif === "adherente" && !adhesionActive(acheteuse);
  return { ok: true, deja, alerteTarif, tarif: a.tarif || "", nom: a.prenom ? a.prenom + " " + a.nom : a.email, email: a.email, evenement: a.evenement };
});
/* Peut donner son avis : événement terminé, et un billet non marqué « absente » */
const peutDonnerAvis = (uid, evId) => {
  const e = evenementSite(evId);
  return !!(e && estPasse(e) && db.prepare("SELECT id FROM achats WHERE utilisateur_id = ? AND evenement = ? AND presence <> 'absente'").get(uid, evId));
};
route("GET", "/api/mes-achats", (req, b, u) => {
  exiger(u);
  return { achats: achatsDe(u.id), dons: db.prepare("SELECT id, montant, date FROM dons WHERE utilisateur_id = ? ORDER BY date DESC").all(u.id), avis: db.prepare("SELECT evenement, note, commentaire, statut FROM avis WHERE utilisateur_id = ?").all(u.id), emailConfirme: !!u.email_confirme };
});
route("POST", "/api/avis", (req, b, u) => {
  exiger(u);
  const ev = txt(b.evenement, 60), note = Number(b.note);
  if (!peutDonnerAvis(u.id, ev)) throw new Erreur(403, "Vous pourrez donner votre avis après l'événement, si vous y avez participé.");
  if (!(note >= 1 && note <= 5 && Number.isInteger(note))) throw new Erreur(400, "Choisissez une note de 1 à 5.");
  db.prepare("INSERT INTO avis (utilisateur_id, evenement, note, commentaire) VALUES (?, ?, ?, ?) ON CONFLICT(utilisateur_id, evenement) DO UPDATE SET note = excluded.note, commentaire = excluded.commentaire, cree_le = datetime('now')")
    .run(u.id, ev, note, txt(b.commentaire, 1000));
  return { ok: true };
});
route("DELETE", "/api/avis", (req, b, u) => {
  exiger(u);
  db.prepare("DELETE FROM avis WHERE utilisateur_id = ? AND evenement = ?").run(u.id, txt(b.evenement, 60));
  return { ok: true };
});
/* Avis publiés sur un événement (visibles de toutes et tous, signés du nom choisi dans la fiche) */
route("GET", "/api/avis", (req) => {
  const ev = new URL(req.url, "http://x").searchParams.get("evenement") || "";
  const liste = db.prepare("SELECT a.note, a.commentaire, a.cree_le, u.prenom, u.nom, u.pseudo, u.affichage FROM avis a JOIN utilisateurs u ON u.id = a.utilisateur_id WHERE a.evenement = ? AND a.statut = 'publie' ORDER BY a.cree_le DESC").all(ev)
    .map((a) => { const aff = affichageDe(a); return { note: a.note, commentaire: a.commentaire, date: a.cree_le.slice(0, 10), auteur: aff.nom === "pseudo" && a.pseudo ? a.pseudo : a.prenom }; });
  const moyenne = liste.length ? Math.round(liste.reduce((s, a) => s + a.note, 0) / liste.length * 10) / 10 : null;
  return { avis: liste, moyenne };
});

/* Notification HelloAsso : à déclarer dans HelloAsso (Mon compte > Intégrations et API > Notifications)
   avec l'adresse https://VOTRE-SITE/api/helloasso?cle=VOTRE_CLE (variable HELLOASSO_CLE) */
route("POST", "/api/helloasso", (req, b) => {
  const cle = new URL(req.url, "http://x").searchParams.get("cle") || "";
  const attendue = process.env.HELLOASSO_CLE || "";
  if (!attendue || cle.length !== attendue.length || !crypto.timingSafeEqual(Buffer.from(cle), Buffer.from(attendue))) throw new Erreur(403, "Clé invalide.");
  if (b.eventType !== "Order" || !b.data) return { ok: true, ignore: true };
  const d = b.data, email = txt(d.payer && d.payer.email, 200).toLowerCase(), slug = txt(d.formSlug, 200);
  if (!emailOk(email)) return { ok: true, ignore: true };
  const type = d.formType === "Membership" ? "adhesion" : d.formType === "Event" ? "billet" : "autre";
  /* l'événement du site dont le lien de billetterie contient ce formulaire HelloAsso,
     et le tarif payé : formulaire réservé aux adhérentes (lien saisi par le bureau) ou public */
  const liensAdh = db.prepare("SELECT evenement, lien FROM billetterie WHERE lien <> ''").all();
  const evPublic = slug && evenementsSite().find((e) => e.billetterie && e.billetterie.indexOf("/" + slug) > -1);
  const lienAdh = slug && liensAdh.find((l) => l.lien.indexOf("/" + slug) > -1);
  const evId = evPublic ? evPublic.id : lienAdh ? lienAdh.evenement : "";
  const evInfo = evId && evenementSite(evId);
  const v = db.prepare("SELECT id FROM utilisateurs WHERE email = ? AND email_confirme = 1").get(email);
  const date = txt(d.date, 10) || aujourdhui();
  const items = Array.isArray(d.items) && d.items.length ? d.items : [{ id: d.id, name: d.formName || slug, amount: d.amount && d.amount.total, type: d.formType === "Donation" ? "Donation" : "" }];
  items.forEach((it) => {
    const montant = (Number(it.amount) || 0) / 100, ref = "ha-" + txt(it.id || d.id, 60);
    /* un don : formulaire de don, ou don ajouté au moment d'acheter un billet */
    if (d.formType === "Donation" || it.type === "Donation") {
      db.prepare("INSERT OR IGNORE INTO dons (utilisateur_id, email, montant, date, source, reference) VALUES (?, ?, ?, ?, 'helloasso', ?)").run(v ? v.id : null, email, montant, date, ref);
      return;
    }
    let tarif = "";
    if (type === "billet") {
      if (lienAdh && !evPublic) tarif = "adherente";
      else if (evPublic && !lienAdh) tarif = "normal";
      else if (evInfo && evInfo.tarifs && !evInfo.tarifs.gratuit) tarif = montant > 0 && montant <= evInfo.tarifs.adherente ? "adherente" : "normal"; // même formulaire : on se fie au montant
    }
    db.prepare("INSERT OR IGNORE INTO achats (utilisateur_id, email, evenement, type, libelle, montant, date, source, reference, tarif) VALUES (?, ?, ?, ?, ?, ?, ?, 'helloasso', ?, ?)")
      .run(v ? v.id : null, email, type === "adhesion" ? "" : evId, type, txt(it.name || d.formName || slug, 200), montant, date, ref, tarif);
  });
  if (v) rattacherAchats(v.id);
  return { ok: true };
});

/* Bureau : participations (ajout manuel pour AssoConnect, espèces…, présence) et modération des avis */
route("GET", "/api/admin/participations", (req, b, u) => {
  exiger(u, "admin");
  return {
    achats: db.prepare("SELECT a.*, u.prenom, u.nom FROM achats a LEFT JOIN utilisateurs u ON u.id = a.utilisateur_id ORDER BY a.date DESC, a.id DESC LIMIT 500").all()
      .map((a) => Object.assign(a, { alerteTarif: a.tarif === "adherente" && !adhesionActive(a.utilisateur_id ? db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(a.utilisateur_id) : null) })),
    dons: db.prepare("SELECT d.*, u.prenom, u.nom FROM dons d LEFT JOIN utilisateurs u ON u.id = d.utilisateur_id ORDER BY d.date DESC, d.id DESC LIMIT 500").all(),
    avis: db.prepare("SELECT a.id, a.evenement, a.note, a.commentaire, a.statut, a.cree_le, u.prenom, u.nom, u.email FROM avis a JOIN utilisateurs u ON u.id = a.utilisateur_id ORDER BY a.cree_le DESC LIMIT 300").all()
  };
});
route("POST", "/api/admin/achats", (req, b, u) => {
  exiger(u, "admin");
  const email = txt(b.email, 200).toLowerCase();
  if (!emailOk(email)) throw new Erreur(400, "Adresse e-mail invalide.");
  const type = ["billet", "adhesion", "autre", "don"].indexOf(b.type) > -1 ? b.type : "billet";
  const evId = type === "billet" ? txt(b.evenement, 60) : "";
  if (type === "billet" && !evenementSite(evId)) throw new Erreur(400, "Choisissez l'événement.");
  const date = dateOk(b.date) ? b.date : aujourdhui();
  const montant = Math.max(0, Number(b.montant) || 0);
  const v = db.prepare("SELECT id FROM utilisateurs WHERE email = ? AND email_confirme = 1").get(email);
  if (type === "don") {
    if (!montant) throw new Erreur(400, "Indiquez le montant du don.");
    db.prepare("INSERT INTO dons (utilisateur_id, email, montant, date, source, reference) VALUES (?, ?, ?, ?, 'manuel', ?)").run(v ? v.id : null, email, montant, date, "man-" + crypto.randomBytes(8).toString("hex"));
    return { ok: true, rattache: !!v };
  }
  db.prepare("INSERT INTO achats (utilisateur_id, email, evenement, type, libelle, montant, date, source, reference, presence, tarif) VALUES (?, ?, ?, ?, ?, ?, ?, 'manuel', ?, ?, ?)")
    .run(v ? v.id : null, email, evId, type, txt(b.libelle, 200) || (evId ? evenementSite(evId).titre : type === "adhesion" ? "Cotisation" : "Achat"),
      montant, date, "man-" + crypto.randomBytes(8).toString("hex"), ["inscrite", "presente", "absente"].indexOf(b.presence) > -1 ? b.presence : "inscrite",
      type === "billet" && ["adherente", "normal"].indexOf(b.tarif) > -1 ? b.tarif : "");
  if (v) rattacherAchats(v.id);
  return { ok: true, rattache: !!v };
});
route("PUT", "/api/admin/achats/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  if (["inscrite", "presente", "absente"].indexOf(b.presence) < 0) throw new Erreur(400, "Présence inconnue.");
  db.prepare("UPDATE achats SET presence = ? WHERE id = ?").run(b.presence, Number(p.id));
  return { ok: true };
});
route("DELETE", "/api/admin/achats/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  db.prepare("DELETE FROM achats WHERE id = ?").run(Number(p.id));
  return { ok: true };
});
route("PUT", "/api/admin/avis/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  if (["publie", "masque"].indexOf(b.statut) < 0) throw new Erreur(400, "Statut inconnu.");
  db.prepare("UPDATE avis SET statut = ? WHERE id = ?").run(b.statut, Number(p.id));
  return { ok: true };
});

/* ---------- Événements organisés par les partenaires (publiés après validation du bureau) ---------- */
const champsEvP = (b) => {
  const e = { titre: txt(b.titre, 120), description: txt(b.description, 1500), debut: txt(b.debut, 16), fin: txt(b.fin, 16), lieu: txt(b.lieu, 200), tarif: txt(b.tarif, 120), lien: url(b.lien) };
  if (!e.titre) throw new Erreur(400, "Donnez un titre à l'événement.");
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.debut)) throw new Erreur(400, "Indiquez la date et l'heure de début.");
  if (e.fin && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.fin) || e.fin < e.debut)) throw new Erreur(400, "La fin doit être après le début.");
  return e;
};
const monPartenaire = (u) => { const p = db.prepare("SELECT id FROM partenaires WHERE utilisateur_id = ?").get(u.id); if (!p) throw new Erreur(403, "Fiche partenaire introuvable."); return p.id; };
route("GET", "/api/evenements-partenaires", () => ({
  evenements: db.prepare("SELECT e.id, e.titre, e.description, e.debut, e.fin, e.lieu, e.tarif, e.lien, p.nom AS partenaire, p.logo, p.site FROM evenements_partenaires e JOIN partenaires p ON p.id = e.partenaire_id WHERE e.statut = 'publie' AND p.statut = 'publie' AND (CASE WHEN e.fin <> '' THEN e.fin ELSE e.debut END) >= ? ORDER BY e.debut")
    .all(new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 16))
}));
route("GET", "/api/mes-evenements", (req, b, u) => {
  exiger(u, "partenaire");
  return { evenements: db.prepare("SELECT * FROM evenements_partenaires WHERE partenaire_id = ? ORDER BY debut DESC").all(monPartenaire(u)) };
});
route("POST", "/api/mes-evenements", (req, b, u) => {
  exiger(u, "partenaire");
  const e = champsEvP(b), pid = monPartenaire(u);
  db.prepare("INSERT INTO evenements_partenaires (partenaire_id, titre, description, debut, fin, lieu, tarif, lien) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(pid, e.titre, e.description, e.debut, e.fin, e.lieu, e.tarif, e.lien);
  return { ok: true };
});
route("PUT", "/api/mes-evenements/:id", (req, b, u, res, p) => {
  exiger(u, "partenaire");
  const e = champsEvP(b);
  /* toute modification repasse par la validation du bureau */
  const r = db.prepare("UPDATE evenements_partenaires SET titre = ?, description = ?, debut = ?, fin = ?, lieu = ?, tarif = ?, lien = ?, statut = 'en_attente' WHERE id = ? AND partenaire_id = ?")
    .run(e.titre, e.description, e.debut, e.fin, e.lieu, e.tarif, e.lien, Number(p.id), monPartenaire(u));
  if (!r.changes) throw new Erreur(404, "Événement introuvable.");
  return { ok: true };
});
route("DELETE", "/api/mes-evenements/:id", (req, b, u, res, p) => {
  exiger(u, "partenaire");
  db.prepare("DELETE FROM evenements_partenaires WHERE id = ? AND partenaire_id = ?").run(Number(p.id), monPartenaire(u));
  return { ok: true };
});
route("PUT", "/api/admin/evenements-partenaires/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  if (["en_attente", "publie", "refuse"].indexOf(b.statut) < 0) throw new Erreur(400, "Statut inconnu.");
  db.prepare("UPDATE evenements_partenaires SET statut = ? WHERE id = ?").run(b.statut, Number(p.id));
  return { ok: true };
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
    const resultat = await r.fn(req, corps, u, res, params.groups || {});
    if (!res.headersSent) envoyer(res, 200, resultat); // une route peut répondre elle-même (redirection)
  } catch (e) {
    if (!(e instanceof Erreur)) console.error(e);
    envoyer(res, e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : "Erreur du serveur." });
  }
}).listen(PORT, HOST, () => console.log("Women Business : http://" + HOST + ":" + PORT));

setInterval(() => db.prepare("DELETE FROM sessions WHERE expire < ?").run(Date.now()), 36e5).unref();
