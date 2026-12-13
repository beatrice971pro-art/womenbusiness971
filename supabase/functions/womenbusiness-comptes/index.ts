// Women Business — création des comptes et nouveaux mots de passe, depuis l'outil de gestion (gestion.html).
//
// Actions (POST, avec la connexion de la personne du bureau) :
//   { action: "creer", email, prenom, nom, telephone, entreprise, role, superAdmin, mdp }
//   { action: "mdp", uid, mdp }
//   { action: "supprimer", uid }   (supprime aussi l'identifiant de connexion s'il ne sert à aucun autre site du projet)
//
// Les droits sont vérifiés dans la base par womenbusiness.gestion_compte() (voir supabase.sql) :
//  · une administratrice crée et gère les adhérentes et les partenaires ;
//  · seule la super administratrice crée et gère les comptes du bureau.
// Le projet « sites-clients » est partagé : si l'adresse a déjà un identifiant (par exemple pour
// l'outil du restaurant), il est réutilisé tel quel et son mot de passe ne change pas.
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.

const env = (k: string) => Deno.env.get(k) ?? "";
const URL_ = env("SUPABASE_URL");
const CLE = env("SUPABASE_SERVICE_ROLE_KEY");
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reponse = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { ...CORS, "content-type": "application/json" } });
const service = { apikey: CLE, Authorization: "Bearer " + CLE, "content-type": "application/json" };

async function appeler(chemin: string, init: RequestInit = {}) {
  const extra = chemin.startsWith("/rest/") ? { "Content-Profile": "womenbusiness", "Accept-Profile": "womenbusiness" } : {};
  const r = await fetch(URL_ + chemin, { ...init, headers: { ...service, ...extra, ...(init.headers || {}) } });
  const t = await r.text();
  let d: any = null;
  try { d = t ? JSON.parse(t) : null; } catch { d = t; }
  if (!r.ok) {
    const m = (d && (d.message || d.msg || d.error_description || d.error)) || "Erreur " + r.status;
    const e = new Error(String(m)); (e as any).statut = r.status; throw e;
  }
  return d;
}
const regle = (appelant: string, action: string, d: unknown) =>
  appeler("/rest/v1/rpc/gestion_compte", { method: "POST", body: JSON.stringify({ appelant, action, d }) });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reponse({ erreur: "Méthode non acceptée." }, 405);

  // Qui appelle ? (la connexion de la personne, envoyée par le site)
  const qui = await fetch(URL_ + "/auth/v1/user", { headers: { apikey: CLE, Authorization: req.headers.get("authorization") || "" } });
  if (!qui.ok) return reponse({ erreur: "Connectez-vous pour continuer." }, 401);
  const moi = await qui.json();

  let p: any;
  try { p = await req.json(); } catch { return reponse({ erreur: "Données illisibles." }, 400); }
  const mdp = String(p.mdp || "");

  try {
    if (p.action === "mdp") {
      if (mdp.length < 8) return reponse({ erreur: "Le mot de passe doit faire au moins 8 caractères." }, 400);
      await regle(moi.id, "mdp", { uid: p.uid });
      await appeler("/auth/v1/admin/users/" + encodeURIComponent(String(p.uid)), { method: "PUT", body: JSON.stringify({ password: mdp }) });
      return reponse({ ok: true });
    }
    if (p.action === "creer") {
      const d = {
        email: String(p.email || "").trim().toLowerCase(), prenom: String(p.prenom || ""), nom: String(p.nom || ""),
        telephone: String(p.telephone || ""), entreprise: String(p.entreprise || ""), role: p.role, superAdmin: p.superAdmin === true,
      };
      const prep = await regle(moi.id, "preparer", d);
      let uid = prep && prep.existant, existant = !!uid;
      if (!uid) {
        if (mdp.length < 8) return reponse({ erreur: "Mot de passe provisoire : 8 caractères minimum." }, 400);
        const u = await appeler("/auth/v1/admin/users", { method: "POST", body: JSON.stringify({
          email: d.email, password: mdp, email_confirm: true,
          user_metadata: { site: "womenbusiness", type: d.role === "partenaire" ? "partenaire" : "adherente", prenom: d.prenom, nom: d.nom },
        }) });
        uid = u.id || (u.user && u.user.id);
      }
      await regle(moi.id, "creer", { ...d, uid });
      return reponse({ ok: true, id: uid, existant });
    }
    if (p.action === "supprimer") {
      // la base vérifie les droits, efface la fiche et dit si l'identifiant sert encore à un autre site du projet
      const r = await regle(moi.id, "supprimer", { uid: p.uid });
      let identifiantSupprime = false;
      if (r && r.identifiantLibre) {
        await appeler("/auth/v1/admin/users/" + encodeURIComponent(String(p.uid)), { method: "DELETE" });
        identifiantSupprime = true;
      }
      return reponse({ ok: true, identifiantSupprime });
    }
    return reponse({ erreur: "Action inconnue." }, 400);
  } catch (e) {
    const statut = (e as any).statut;
    // les refus de la base (droits, e-mail…) sont des messages en français destinés à la personne
    return reponse({ erreur: String((e as Error).message || e) }, statut && statut < 500 ? 400 : 500);
  }
});
