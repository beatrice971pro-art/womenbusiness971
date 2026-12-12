# Women Business : comptes, adhésions et formulaires en ligne

Le site peut fonctionner de deux façons :

| | Sans base de données (aujourd'hui) | Avec la base en ligne (après ce guide) |
|---|---|---|
| **Mon compte** | Démonstration : gardé dans le navigateur de la personne | Vrai compte membre (e-mail + mot de passe), retrouvé sur n'importe quel appareil |
| **Formulaires** (adhésion, inscription, contact, partenariat, Awards, lettre d'info) | Envoyés par Formspree, ou ouvrent la messagerie | Enregistrés en ligne et visibles dans l'**espace bureau** (et, en plus, envoyés par Formspree s'il est configuré) |
| **Adhésion** | Indicative | Le bureau passe la membre en « Adhérente » : elle le voit dans son compte |

Tant que les clés ne sont pas collées dans `js/config.js`, rien ne change : on peut donc préparer la base tranquillement.

La base utilisée est le projet Supabase partagé **sites-clients** (le même que Restaurant L'Express).
Women Business y a son propre espace, **`wb`**, séparé de celui du restaurant (`lexpress`) :
les tables de l'un ne sont pas visibles par l'autre.

---

## Étape 1 · Créer l'espace `wb` dans Supabase (5 minutes)

1. Ouvrir <https://supabase.com/dashboard> → projet **sites-clients**.
2. Menu de gauche **SQL Editor** → **New query**.
3. Ouvrir le fichier `supabase-wb.sql` de ce dépôt (sur GitHub : cliquer dessus → bouton **Copy raw file**),
   le coller dans l'éditeur → **Run**. Message attendu : *Success. No rows returned*.
   (Ce fichier peut être relancé sans risque après une mise à jour : il n'efface rien.)
4. **Project Settings** (roue dentée) → **Data API** → **Exposed schemas** :
   ajouter **`wb`** (en gardant `public` et `lexpress`) → **Save**. **Indispensable**, sinon le site ne trouve pas ses tables.

## Étape 2 · Ouvrir la création de comptes

Menu **Authentication** :

1. **Sign In / Providers** (ou *Providers*) → en haut, **Allow new users to sign up** : **activé** → Save.
   *Sans risque pour le restaurant :* un compte créé sur le site Women Business n'ouvre pas l'outil du restaurant
   (il faut y être ajouté par l'administratrice).
2. Même page, **Email** → **Confirm email** :
   - **désactivé** (conseillé pour commencer) : le compte est utilisable tout de suite ;
   - activé : la personne doit cliquer sur un lien reçu par e-mail. **Ne l'activez qu'après l'étape 3**, car le service d'e-mail
     fourni d'office par Supabase n'envoie qu'aux adresses de l'équipe du projet et très peu d'e-mails par heure.
3. **URL Configuration** → **Redirect URLs** → **Add URL** : l'adresse du site Women Business suivie de `**`, par exemple
   `https://beatrice971pro-art.github.io/womenbusiness971/**` (ou votre nom de domaine s'il en a un).
   Ne changez pas le *Site URL* (il reste celui du restaurant).

## Étape 3 (conseillée) · « Mot de passe oublié » : envoyer les e-mails depuis la boîte Gmail

Pour que les membres puissent recevoir le lien « Mot de passe oublié », Supabase doit pouvoir envoyer des e-mails.
Le plus simple et gratuit : la boîte **womenbusiness971@gmail.com**.

1. Dans le compte Google de l'association : **Gérer votre compte Google → Sécurité** →
   activer la **Validation en deux étapes** (si ce n'est pas déjà fait).
2. Toujours dans Sécurité, chercher **Mots de passe des applications** → créer un mot de passe nommé « Supabase »
   → Google affiche 16 lettres : **les copier** (on ne les revoit plus).
3. Supabase → **Authentication → Emails** (ou *Notifications → Email*) → **SMTP Settings** → **Enable custom SMTP** :
   - Sender email : `womenbusiness971@gmail.com` · Sender name : `Women Business`
   - Host : `smtp.gmail.com` · Port : `465`
   - Username : `womenbusiness971@gmail.com` · Password : les 16 lettres → **Save**.
4. Facultatif : dans **Email Templates**, traduire les messages en français (« Reset password », « Confirm signup »).

Ces 16 lettres restent dans Supabase : ne les mettez **jamais** dans les fichiers du site ni sur GitHub.
(Le restaurant n'envoie aucun e-mail par Supabase : ce réglage ne le gêne pas.)

## Étape 4 · Coller les clés dans le site

1. Supabase → **Project Settings → API** (ou *Data API*) : copier la **Project URL** et la clé **anon public**
   (ce sont **les mêmes** que pour le restaurant ; jamais la clé *service_role*).
2. Sur GitHub, dépôt **womenbusiness971** → dossier `js` → `config.js` → crayon ✏️ (*Edit this file*).
3. Remplir :
   ```js
   supabaseUrl: "https://xxxxxxxx.supabase.co",
   supabaseKey: "eyJhbGciOi...",
   schema: "wb",
   ```
4. **Commit changes**. Une à deux minutes plus tard, le site en ligne utilise la base.

## Étape 5 · Donner l'accès à l'espace bureau

1. Créer le compte de la personne du bureau : sur le site → **Mon compte → Créer mon compte**
   (ou Supabase → **Authentication → Users → Add user → Create new user**, en cochant *Auto Confirm User*).
2. Supabase → **SQL Editor** → nouvelle requête, en remplaçant l'e-mail si besoin :
   ```sql
   insert into wb.profils (user_id, nom)
     select id, 'Bureau' from auth.users where email = 'womenbusiness971@gmail.com'
   on conflict (user_id) do nothing;
   ```
   → **Run**. Recommencer avec chaque e-mail à autoriser.
3. Ouvrir **`espace-bureau.html`** (ex. `https://beatrice971pro-art.github.io/womenbusiness971/espace-bureau.html`),
   se connecter. Ajoutez cette page à vos favoris : elle n'apparaît pas dans le menu du site et n'est pas référencée par Google.

Retirer un accès : `delete from wb.profils where user_id = (select id from auth.users where email = '...');`

---

## Au quotidien : l'espace bureau

**Demandes reçues** : chaque formulaire envoyé sur le site (adhésion, inscription à un événement, contact, partenariat,
candidature aux Awards, lettre d'info). Le nombre de demandes à traiter s'affiche dans l'onglet et dans le titre de la page.
- **Répondre par e-mail** ouvre votre messagerie avec l'adresse et l'objet déjà remplis.
- **Marquer comme traitée** la range dans « Déjà traitées » (menu en haut). **Supprimer** l'efface définitivement.
- Filtre par formulaire, recherche par nom ou e-mail, **Exporter (Excel)** : fichier `.csv` qui s'ouvre dans Excel.
- La page se met à jour toute seule toutes les 2 minutes tant qu'elle est ouverte (ou bouton **↻ Actualiser**).

**Membres et adhésions** : toutes les personnes qui ont créé un compte.
- Quand une membre connectée envoie le formulaire d'adhésion, elle passe d'elle-même en **Demande en cours**.
- Après le paiement, choisir **Adhérente** dans la colonne Adhésion : c'est enregistré aussitôt (contour vert),
  et la membre voit « Adhérente » dans son compte.
- **Note du bureau** : remarque interne (ex. « payé le 12/01 en espèces »), jamais visible par la membre.
- Les adhésions ne s'arrêtent pas toutes seules : en début d'année, repassez les membres non renouvelées en « Non adhérente ».

**Être prévenue par e-mail** d'une nouvelle demande : facultatif. Créez un formulaire gratuit sur <https://formspree.io>
et collez son adresse dans `formspree:` de `js/config.js` : chaque demande est alors enregistrée dans l'espace bureau
**et** envoyée par e-mail.

## Ce que voit une membre (« Mon compte »)

Créer son compte, se connecter, « Mot de passe oublié » (si l'étape 3 est faite), son état d'adhésion,
ses inscriptions aux événements, ses coordonnées (modifiables), et **Supprimer mon compte**, qui efface sa fiche et ses demandes.
Les formulaires du site sont pré-remplis quand elle est connectée.

## Sécurité, en bref

- Une visiteuse peut **envoyer** un formulaire mais ne peut **relire** aucune demande, même la sienne si elle n'a pas de compte.
- Une membre ne voit que sa fiche et ses propres demandes ; elle ne peut pas se déclarer « Adhérente » elle-même
  (la base le refuse, quoi qu'on envoie).
- Seuls les comptes inscrits dans `wb.profils` ouvrent l'espace bureau.
- Les comptes du restaurant et ceux de Women Business sont rangés à part (`lexpress` / `wb`) dans le même projet.

## En cas de souci

| Message ou symptôme | Cause probable |
|---|---|
| « La création de compte n'est pas encore ouverte » | Étape 2.1 : *Allow new users to sign up* désactivé |
| La membre doit cliquer sur un lien mais ne reçoit rien | *Confirm email* activé sans l'étape 3 : désactivez-le, ou faites l'étape 3 |
| Formulaire : « L'envoi a échoué » / erreur *schema must be one of…* | Étape 1.4 : `wb` absent des *Exposed schemas* |
| Espace bureau : « Ce compte n'a pas accès » | Étape 5.2 non faite pour cet e-mail |
| « Pas encore relié » dans l'espace bureau | Clés absentes de `js/config.js` (étape 4) |
| Le lien « mot de passe oublié » renvoie vers le site du restaurant | Étape 2.3 : adresse du site Women Business absente des *Redirect URLs* |
