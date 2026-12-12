// Women Business — réception des notifications HelloAsso (billets, cotisations, dons).
//
// HelloAsso appelle cette adresse à chaque paiement :
//   https://VOTRE-PROJET.supabase.co/functions/v1/womenbusiness-helloasso?cle=VOTRE_CLE
// La clé est un secret choisi par l'association, enregistré dans Supabase
// (Edge Functions → Secrets) sous le nom HELLOASSO_CLE : sans la bonne clé, rien n'est enregistré.
//
// La fonction transmet la notification à womenbusiness.helloasso() (voir supabase.sql), qui range
// le billet, la cotisation ou le don, et le rattache au compte qui a la même adresse e-mail (confirmée).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.

const env = (k: string) => Deno.env.get(k) ?? "";
const reponse = (d: unknown, status = 200) =>
  new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });

/* comparaison à durée constante : on ne laisse pas deviner la clé caractère par caractère */
function memeCle(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return reponse({ erreur: "Méthode non acceptée." }, 405);
  const attendue = env("HELLOASSO_CLE");
  const cle = new URL(req.url).searchParams.get("cle") ?? "";
  if (!attendue) return reponse({ erreur: "Secret HELLOASSO_CLE non configuré dans Supabase." }, 500);
  if (!memeCle(cle, attendue)) return reponse({ erreur: "Clé invalide." }, 403);

  let payload: unknown;
  try { payload = await req.json(); } catch { return reponse({ erreur: "Données illisibles." }, 400); }

  const service = env("SUPABASE_SERVICE_ROLE_KEY");
  const r = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/helloasso", {
    method: "POST",
    headers: {
      apikey: service, Authorization: "Bearer " + service, "content-type": "application/json",
      "Content-Profile": "womenbusiness", "Accept-Profile": "womenbusiness",
    },
    body: JSON.stringify({ payload }),
  });
  const texte = await r.text();
  if (!r.ok) {
    console.error("Enregistrement HelloAsso impossible :", r.status, texte);
    return reponse({ erreur: "Enregistrement impossible." }, 500); // HelloAsso réessaiera plus tard
  }
  return reponse({ ok: true });
});
