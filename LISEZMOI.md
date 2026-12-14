# Women Business — mise en ligne et configuration

Site : **https://women-business971.fr** · Espace membres : **https://women-business971.fr/espace.html**

Le site fonctionne comme celui de Restaurant L'Express :

| | Où | Coût |
|---|---|---|
| **Les pages du site** | GitHub Pages (dépôt `womenbusiness971`) | gratuit |
| **Les comptes et les données** (adhérentes, partenaires, offres, billets, avis…) | Supabase, projet **`sites-clients`** (le même que L'Express), dans un espace à part nommé **`womenbusiness`** | gratuit |
| **Le nom de domaine** | OVH, `women-business971.fr` ✓ | déjà payé |
| **Les paiements** (billets, cotisations, dons) | HelloAsso (ou AssoConnect) | gratuit pour l'association |

Les données de Women Business et celles du restaurant ne se mélangent pas : chaque site a son espace et ses règles.
Une personne peut utiliser le même e-mail et le même mot de passe sur les deux sites, mais un compte Women Business ne donne **aucun** accès à l'outil du restaurant, et inversement.

## Ce qu'il y a dans le dossier

| Fichier | À quoi il sert |
|---|---|
| `index.html`, `association.html`, `agenda.html`, `actualites.html`, `article.html`, `partenaires.html`, `adherer.html`, `contact.html` | les pages publiques |
| `espace.html` | **Mon espace** : adhérentes, partenaires et bureau (connexion par e-mail + mot de passe) |
| `gestion.html` | **l'outil de gestion** du bureau : publications, utilisatrices et profils, mise à disposition, courriers et documents types, structure du site |
| `verifier.html` | la page qui s'ouvre quand on scanne une carte d'adhérente ou un billet (QR code) |
| `js/config.js` | **les réglages** : connexion à Supabase (déjà remplie), coordonnées, lien de don |
| `js/events.js` | **l'agenda de départ** : date, thème et description de chaque événement (ensuite, tout se gère dans l'outil de gestion › *Agenda*) |
| `js/news.js` | les actualités |
| `supabase.sql` | l'espace `womenbusiness` dans la base : à coller dans Supabase (on peut le relancer après chaque mise à jour, rien n'est effacé) |
| `supabase/functions/womenbusiness-helloasso` | la fonction serveur qui reçoit les paiements HelloAsso |
| `supabase/functions/womenbusiness-comptes` | la fonction serveur qui crée les comptes et change les mots de passe depuis l'outil de gestion |
| `.github/workflows/` | l'installation automatique de ces fonctions depuis GitHub |
| `CNAME` | le nom de domaine pour GitHub (ne pas supprimer) |
| `css/`, `img/`, `js/` (autres fichiers), `js/vendor/` | ne pas toucher (styles, images, programmes, bibliothèques) |

---

## Étape 1 — Supabase : l'espace Women Business (20 minutes)

Le projet **`sites-clients`** existe déjà (créé pour L'Express). On y ajoute seulement l'espace de Women Business.

**S1.** supabase.com → se connecter → ouvrir le projet **`sites-clients`**.

**S2. Créer l'espace.** Menu de gauche **SQL Editor** → *New query* → coller **tout** le contenu de `supabase.sql` → **Run**.
Le résultat, en bas, doit afficher `{"ok": true, "mode": "supabase"}`.
On pourra relancer ce même fichier après une mise à jour du site : rien n'est effacé.

**S3. Rendre l'espace visible pour le site.** **Project Settings** (roue dentée) → **Data API** → *Exposed schemas* :
ajouter **`womenbusiness`**. Garder ceux qui y sont déjà (**`lexpress`**, `public`, `graphql_public`) → **Save**.
**Sans cette étape, le site affiche une erreur à la connexion.**

**S4. Autoriser les inscriptions.** **Authentication → Sign In / Providers** :
- **Allow new users to sign up** → **activé**.
  Pour L'Express, ce réglage avait été désactivé. Le réactiver est sans risque pour le restaurant : un compte créé sur le site de Women Business n'a aucun accès à l'outil du restaurant (seules les personnes inscrites dans `lexpress.profils` y entrent).
- Rubrique **Email** : **Confirm email** → **activé** (l'adhérente doit cliquer sur le lien reçu pour activer son compte) ; *Minimum password length* : **8**.

**S5. Adresses autorisées.** **Authentication → URL Configuration** :
- *Site URL* : **ne pas changer** (elle reste celle du restaurant).
- *Redirect URLs* → **Add URL**, trois fois :
  `https://women-business971.fr/**` · `https://www.women-business971.fr/**` · `https://beatrice971pro-art.github.io/**`
  → **Save**. (Ce sont les pages vers lesquelles les e-mails de confirmation et de mot de passe oublié peuvent renvoyer.)

**S6. L'envoi des e-mails (important).** L'expéditeur fourni par Supabase n'envoie que **quelques e-mails par heure** : c'est fait pour les essais, pas pour une association. Il faut brancher une vraie boîte e-mail :
1. Chez OVH : **Web Cloud → Emails** → votre domaine → créer l'adresse **`contact@women-business971.fr`** (un compte e-mail est souvent inclus avec le domaine ; sinon, l'offre e-mail la moins chère suffit).
2. Dans Supabase : **Authentication → Emails → SMTP Settings** → **Enable custom SMTP** :

   | Champ | Valeur |
   |---|---|
   | Sender email | `contact@women-business971.fr` |
   | Sender name | `Women Business` |
   | Host | `ssl0.ovh.net` |
   | Port | `465` |
   | Username | `contact@women-business971.fr` |
   | Password | le mot de passe de cette boîte |

   → **Save**.
   **Autre solution, sans boîte OVH** : la boîte Gmail de l'association. Compte Google → *Sécurité* → activer la *Validation en deux étapes* → *Mots de passe des applications* → en créer un nommé « Supabase » (16 lettres, à copier tout de suite). Puis dans Supabase : Sender email et Username = `womenbusiness971@gmail.com`, Host = `smtp.gmail.com`, Port = `465`, Password = les 16 lettres.
   Bon à savoir : ce réglage vaut pour tout le projet. Si un jour l'outil du restaurant envoie un e-mail de mot de passe oublié, il partira aussi de cette adresse.

**S7. Les e-mails en français.** **Authentication → Emails → Templates** :
- **Confirm signup** : *Subject* = `Confirmez votre adresse · Women Business`, et dans *Message body*, remplacer tout par le modèle de l'annexe A → **Save**.
- **Reset password** (mot de passe oublié) : *Subject* = `Choisissez un nouveau mot de passe`, corps = annexe B → **Save**. (Ce modèle est neutre, car il sert aussi au restaurant.)
- **Change email address** (facultatif) : *Subject* = `Confirmez votre nouvelle adresse e-mail`, corps = annexe C.

**S8. Votre accès « bureau ».** Votre identifiant existe déjà (celui de l'outil du restaurant) : même e-mail, même mot de passe.
**SQL Editor** → *New query* → coller, en mettant **votre** e-mail → **Run** (résultat attendu : *Success*) :
```sql
insert into womenbusiness.membres (user_id, email, role, prenom, nom, adhesion)
  select id, lower(email), 'admin', 'Béatrice', '', 'active' from auth.users where email = 'VOTRE-EMAIL'
on conflict (user_id) do update set role = 'admin';
```
Vérifier (doit afficher une ligne avec `admin`) :
```sql
select prenom, role, email from womenbusiness.membres where role = 'admin';
```
Si la requête n'ajoute rien, c'est que cet e-mail n'a pas encore d'identifiant : **Authentication → Users → Add user → Create new user** (cocher *Auto Confirm User*), puis relancer la requête.
Pour donner le rôle « bureau » à une autre personne, elle crée d'abord son compte sur le site, puis :
```sql
update womenbusiness.membres set role = 'admin' where email = 'SON-EMAIL';
```

**S8 bis. Si l'ancienne version (espace `wb`) avait été installée.** Une première version du site utilisait un espace nommé `wb` (fichier `supabase-wb.sql`). Elle est remplacée par l'espace `womenbusiness`. Si vous aviez lancé `supabase-wb.sql` :
- **Project Settings → Data API → Exposed schemas** : retirer `wb` (garder `womenbusiness`, `lexpress`, `public`, `graphql_public`) → *Save* ;
- s'il contient des messages à garder, les noter d'abord (*SQL Editor* : `select * from wb.demandes;`), puis supprimer l'ancien espace : `drop schema wb cascade;`
  Cela n'efface aucun identifiant de connexion (ils sont communs au projet) et ne touche ni au restaurant ni à `womenbusiness`.

**S9. `js/config.js`** : rien à faire, l'adresse du projet et la clé *anon public* sont déjà remplies (les mêmes que pour L'Express).
Cette clé est faite pour être publique. **Ne mettez jamais** la clé *service_role* ni la clé *Secret* dans un fichier du site.

---

## Étape 2 — GitHub : mettre le site en ligne (10 minutes)

**G1. Les fichiers sur la branche `main`.** Le site est prêt sur la branche `claude/vigilant-davinci-di8fhh` du dépôt `womenbusiness971`.
Sur la page du dépôt, GitHub propose **Compare & pull request** (sinon : onglet *Pull requests → New pull request*, *compare* = cette branche) → **Create pull request** → **Merge pull request** → **Confirm merge**.
*(Autre solution : **Add file → Upload files** sur `main`, et glisser **le contenu** du dossier `womenbusiness971` du zip.)*

**G2. Dépôt public.** GitHub Pages gratuit exige un dépôt **public** : *Settings → General → Danger Zone → Change visibility → Public*.
Aucun secret n'est dans le dépôt : seule la clé *anon public*, faite pour être publique.

**G3. Activer GitHub Pages.** *Settings → Pages* : *Source* = **Deploy from a branch**, *Branch* = **main**, dossier **/ (root)** → **Save**.

**G4. Vérifier.** Après 1 à 2 minutes : `https://beatrice971pro-art.github.io/womenbusiness971/` affiche le site.

**Mettre à jour plus tard** : modifier un fichier sur GitHub (icône crayon → *Commit changes*) ; le site se met à jour seul en 1 à 2 minutes.

---

## Étape 3 — Le nom de domaine OVH (15 minutes + attente)

**D1. (Recommandé) Protéger le domaine côté GitHub** : photo de profil → **Settings → Pages → Add a domain** → `women-business971.fr` →
GitHub affiche un enregistrement **TXT** (`_github-pages-challenge-beatrice971pro-art`) à ajouter chez OVH (D2), puis **Verify**.

**D2. La zone DNS chez OVH** : **Web Cloud → Noms de domaine → `women-business971.fr` → Zone DNS** :
- **supprimer** les enregistrements **A** et **AAAA** du domaine nu (ils pointent vers la page d'attente d'OVH) et l'entrée **`www`** existante ;
- **ne pas toucher** aux enregistrements **MX**, **SPF** et à ceux qui commencent par `autoconfig`, `autodiscover` ou `_` (ils servent aux e-mails de l'étape S6) ;
- **ajouter 4 enregistrements A** (sous-domaine vide) : `185.199.108.153` · `185.199.109.153` · `185.199.110.153` · `185.199.111.153` ;
- (facultatif) **4 enregistrements AAAA** : `2606:50c0:8000::153` · `2606:50c0:8001::153` · `2606:50c0:8002::153` · `2606:50c0:8003::153` ;
- **ajouter 1 CNAME** : sous-domaine `www` → cible `beatrice971pro-art.github.io.` (avec le point final) ;
- le cas échéant, le **TXT** de D1.

**D3.** Sur GitHub, dans le dépôt : *Settings → Pages → Custom domain* = `women-business971.fr` → **Save**
(le fichier `CNAME` du dépôt contient déjà ce domaine : ne pas le supprimer).

**D4.** Attendre que le contrôle DNS soit vert (de quelques minutes à 24 h), puis cocher **Enforce HTTPS**.
Le HTTPS est indispensable : sans lui, la caméra (scan des billets) et la connexion ne fonctionnent pas.

**D5.** Ouvrir **https://women-business971.fr** : le site s'affiche.

---

## Étape 4 — HelloAsso : billets, cotisations et dons enregistrés tout seuls (15 minutes)

À chaque paiement, HelloAsso prévient le site. Le billet, la cotisation ou le don apparaît alors dans l'espace de la personne (même e-mail), et une cotisation active l'adhésion pour un an. Sans cette étape, tout le reste fonctionne : le bureau saisit alors les paiements à la main (*Mon espace › Participations et avis*).

**F1. Un jeton Supabase pour GitHub.** Supabase → photo de profil → **Account → Access Tokens → Generate new token** :
nom `GitHub`, expiration **7 days** (il ne sert qu'à l'installation). Copier le jeton tout de suite (il ne s'affiche qu'une fois).

**F2. Les deux secrets dans GitHub.** Dépôt `womenbusiness971` → *Settings → Secrets and variables → Actions → New repository secret*, deux fois :

| Name (tapé à la main, en MAJUSCULES) | Secret |
|---|---|
| `SUPABASE_ACCESS_TOKEN` | le jeton de F1 |
| `SUPABASE_PROJECT_ID` | `oyrheihunysjkfgtisle` (à vérifier : Supabase → *Project Settings → General → Project ID*) |

**F3. Installer la fonction.** (Il faut que l'étape **G1** soit faite : le bouton n'apparaît que lorsque les fichiers sont sur `main`.) Onglet **Actions** → dans la colonne de gauche **Fonctions Supabase** → bouton **Run workflow** → *Branch : main* → **Run workflow**. Coche verte = c'est installé.
Vérifier dans Supabase → **Edge Functions** : `womenbusiness-helloasso` apparaît (à côté de `lexpress-comptes`).

**F4. La clé secrète.** Inventer une clé d'au moins 30 lettres et chiffres (par exemple avec un générateur de mots de passe, **sans** caractères spéciaux).
Supabase → **Edge Functions → Secrets** (ou *Manage secrets*) → **Add new secret** : *Name* = `HELLOASSO_CLE`, *Value* = la clé → **Save**.

**F5. Brancher HelloAsso.** HelloAsso → **Mon compte → Intégrations et API → Notifications** (« URL de callback ») → coller :
```
https://oyrheihunysjkfgtisle.supabase.co/functions/v1/womenbusiness-helloasso?cle=LA-CLE-DE-F4
```
→ **Enregistrer**. Ensuite, si vous avez pris un jeton de 7 jours en F1, vous pouvez le supprimer (*Access Tokens → … → Delete*) : la fonction reste installée.

**F6. Les liens de paiement sur le site :**
- **Lien d'inscription public** : dans l'outil de gestion › *Agenda*, champ « Lien d'inscription » de l'événement.
- **Billets au tarif adhérente** : créer sur HelloAsso un tarif (ou un formulaire) réservé, puis le coller dans *Mon espace › Billetterie adhérente* (seules les adhérentes le voient ; au pointage, le site signale un billet adhérente acheté sans adhésion).
- **Dons** : créer un formulaire de don HelloAsso et coller son lien dans `js/config.js` → `don: ""`.
- **Cotisation** : le lien du formulaire d'adhésion HelloAsso dans `js/config.js` → `paiementAdhesion: ""`.

---

## Étape 5 — Vérifications (10 minutes)

**V1.** https://women-business971.fr → **Mon compte → Créer mon compte** avec une adresse personnelle de test → le message *« Vérifiez votre boîte mail »* s'affiche.
**V2.** Ouvrir l'e-mail reçu (expéditeur Women Business) → cliquer le lien → *Mon espace* s'ouvre, connectée.
**V3.** Sur un autre appareil, se connecter avec **votre** compte bureau → *Mon espace › Adhésions* : le compte de test apparaît → choisir **Active** : « Jusqu'au … » s'affiche (un an).
**V4.** Avec le compte de test : *Mon adhésion* montre la **carte d'adhérente** et son QR code. Le scanner avec l'appareil photo d'un téléphone : la page affiche « Adhérente Women Business ».
**V5.** *Mon compte → Mot de passe oublié ?* → l'e-mail arrive → le lien permet de choisir un nouveau mot de passe.
**V6.** Supprimer le compte de test : avec ce compte, *Ma fiche → Supprimer mon compte*. (Son identifiant reste dans *Authentication → Users* : vous pouvez l'y supprimer s'il ne sert à aucun autre site.)

---

## L'outil de gestion (gestion.html)

Adresse : **https://women-business971.fr/gestion.html** (bouton **Outil de gestion** dans *Mon espace* pour le bureau). On s'y connecte avec son compte du site.

**Deux niveaux d'accès :**

| | Administratrice (ex. Johana) | Super administratrice (vous) |
|---|---|---|
| Tableau de bord, publications, agenda, annuaire des partenaires, mise à disposition, courriers et documents types | oui | oui |
| Créer des comptes adhérentes et partenaires, changer leur profil ou leur mot de passe, retirer leur accès | oui | oui |
| Créer, nommer ou retirer une administratrice ou une super administratrice | non | oui |
| **Structure du site** : en-tête et signature des courriers (SIRET, RNA, logo), conseil d'administration, commissions | non | oui |
| **Historique** : connexions (qui, quand, sur quel appareil) et actions (comptes, adhésions, publications, documents, agenda, formulaires, paiements…), 13 mois gardés, export Excel | non | oui |

Les droits sont vérifiés par la base de données : même en bricolant la page, une administratrice ne peut pas dépasser ses droits. Personne ne peut s'enlever ses propres droits (pour éviter de se retrouver sans super administratrice).

**Installation (une seule fois, 5 minutes) :**

**O1.** Supabase → **SQL Editor** → *New query* → coller **tout** `supabase.sql` (version à jour) → **Run**. Rien n'est effacé.

**O2. Vous rendre super administratrice** : *SQL Editor* → *New query* → coller, avec **votre** e-mail → **Run** :
```sql
update womenbusiness.membres set role = 'admin', super_admin = true where email = 'VOTRE-EMAIL';
```
Vérifier (doit afficher votre ligne avec `true`) :
```sql
select prenom, email, role, super_admin from womenbusiness.membres where role = 'admin';
```
Ensuite, les autres rôles se donnent depuis l'outil (*Utilisatrices et profils*), plus besoin de Supabase.

**O3. La fonction de création de comptes** s'installe toute seule : le fichier est sur `main`, l'action GitHub **Fonctions Supabase** l'envoie. Vérifier dans Supabase → **Edge Functions** : `womenbusiness-comptes` apparaît à côté de `womenbusiness-helloasso`. Sinon : onglet **Actions** → **Fonctions Supabase** → **Run workflow** (comme à l'étape F3). Aucun secret à ajouter : Supabase lui fournit sa clé lui-même.

**Ce que contient l'outil :**
- **Publications** : titre, texte, photo, et des cases à cocher pour choisir le public : *tout le site* (page Actualités, et « à la une » sur l'accueil si coché), *les adhérentes* et/ou *les partenaires* (onglet *Infos du bureau* de leur espace). Mise en ligne et retrait programmables, brouillons.
- **Agenda** : créer un événement (titre, thème, date, description, lien d'inscription facultatif), modifier, **dupliquer** (pratique pour une 2ᵉ session), **masquer** puis remettre en ligne. Le site affiche seulement **la date, le thème et la description**, sans prix ni détails, et range les événements **par année**. Il se met à jour aussitôt : page *Agenda*, accueil, *Mon espace*. Les événements de `js/events.js` y apparaissent avec l'étiquette « fichier d'origine » : dès qu'on les modifie dans l'outil, c'est la version de l'outil qui compte.
- **Adhérentes** : la liste des adhérentes avec des onglets *À jour*, *À valider*, *Terminées*, *Sans adhésion*, une recherche, et **⤓ Exporter (Excel)**. Cliquer sur un nom ouvre sa **fiche**.
- **La fiche d'une personne** (depuis *Adhérentes* ou *Utilisatrices et profils*, bouton **Fiche** ou clic sur le nom) : toutes ses informations, modifiables (nom, téléphone, entreprise, activité, ville, site, Instagram, présentation, formule), son adhésion (valider, dates), nouveau mot de passe et **Supprimer le compte**. La suppression efface la fiche, l'adhésion et les avis (les achats restent dans l'historique) ; l'identifiant de connexion est supprimé aussi, sauf s'il sert à un autre site du projet (par exemple l'outil du restaurant). L'adresse e-mail, elle, ne se change pas depuis l'outil.
- **Annuaire des partenaires** : les structures, enseignes et institutions à solliciter (institutions, financeurs, mécènes, traiteurs, fleuristes, médias…), rangées par catégorie, avec recherche, filtre par catégorie et par statut (*Nouveau – à solliciter*, *Déjà sollicité*, *Relancé*, *Réponse positive*, *Réponse négative*, *Sans réponse*), et **⤓ Exporter (Excel)**. Sur chaque fiche, le statut, la date du dernier contact et la suite donnée se changent directement (enregistré aussitôt pour tout le bureau) ; clic sur le nom pour tout modifier ou supprimer la fiche ; **+ Ajouter une fiche**. Réservé au bureau : rien n'est affiché sur le site. Quand un partenaire s'engage, lui créer un compte *Partenaire* (*Utilisatrices et profils*) pour qu'il apparaisse sur la page *Partenaires*.
  Les coordonnées ne sont **jamais** dans ce dépôt (il est public) : les 92 fiches de départ s'importent une fois avec le fichier `import-annuaire-92-partenaires.sql` transmis à part (Supabase › *SQL Editor* › coller › **Run**, après `supabase.sql`).
- **Utilisatrices et profils** : créer un compte avec un mot de passe provisoire (la personne le change ensuite dans *Mon espace*), changer le profil (adhérente, partenaire, administratrice, super administratrice), fiche, nouveau mot de passe, supprimer. Si l'adresse a déjà un identifiant sur un autre site du projet, il est réutilisé et son mot de passe ne change pas.
- **Mise à disposition** : des documents pour les adhérentes, les partenaires ou un partenaire précis, avec une **pièce jointe** (PDF, Word, Excel, image… jusqu'à 4 Mo, gardée dans la base) et/ou un lien (Drive, YouTube…). Les personnes concernées la téléchargent depuis *Mon espace › Supports et replays*. Au-delà de 4 Mo (vidéo…), partager un lien Google Drive. La pièce jointe peut aussi s'ajouter depuis *Mon espace* (bureau).
- **Courriers et documents types** : courrier libre, demande de subvention, attestation d'adhésion, attestation de participation, attestation de don, convention de partenariat, convocation à l'assemblée générale, lettre de remerciement. Aperçu en direct, puis **Imprimer ou enregistrer en PDF** (dans la fenêtre d'impression, choisir « Enregistrer au format PDF »). Les courriers enregistrés sont partagés par tout le bureau.
- **Structure du site** (super administratrice) : en-tête des courriers, signature scannée (visible uniquement par le bureau, jamais sur le site public), conseil d'administration (photo, fonction, mantra, présentation) et commissions : la page *L'association* se met à jour toute seule.

**Sur le téléphone, comme une application** : ouvrir `women-business971.fr/gestion.html` sur le téléphone, puis
- **Android (Chrome)** : bouton **Installer l'application** (tableau de bord ou *Mon compte*), ou menu ⋮ › *Installer l'application* / *Ajouter à l'écran d'accueil* ;
- **iPhone / iPad (Safari)** : bouton **Partager** (carré avec une flèche) › **Sur l'écran d'accueil**.

L'icône « WB Gestion » apparaît sur l'écran d'accueil et l'outil s'ouvre en plein écran, sans barre de navigateur. Toutes les rubriques sont adaptées au petit écran (menu ☰). Rien à installer depuis un magasin d'applications, et les mises à jour du site s'appliquent toutes seules.

Le pointage à l'entrée, la validation des adhésions et des partenaires, la billetterie adhérente et les messages reçus restent dans *Mon espace* (le tableau de bord de l'outil y renvoie).

## Au quotidien

- **L'agenda** : depuis l'outil de gestion (*Agenda*), sur ordinateur ou téléphone. Modifier `js/events.js` sur GitHub reste possible pour les événements qui n'ont jamais été touchés dans l'outil.
- **Les actualités** : depuis l'outil de gestion (*Publications*). Les tout premiers articles restent dans `js/news.js`.
- **Les formulaires du site** (adhésion, inscription, contact, partenariat, candidature aux Awards, lettre d'information) arrivent dans *Mon espace › Messages reçus* : « Répondre » ouvre un e-mail, « Traité » les range.
- **Le bureau** fait tout depuis *Mon espace* : adhésions, partenaires et leurs événements, participations et avis, accueil et pointage (scan des billets), documents, secteurs, offres, billetterie adhérente.
- **Après une mise à jour du site** contenant un nouveau `supabase.sql` : le recoller dans *SQL Editor → Run* (rien n'est effacé).
- **Pause du projet** : un projet Supabase gratuit se met en pause après 7 jours sans aucune visite ; avec deux sites visités, cela n'arrive pas. S'il est en pause : supabase.com → le projet → *Restore*.
- **Sauvegarde** : Supabase → *Database → Backups* (une copie quotidienne est gardée quelques jours sur l'offre gratuite).

## En cas de problème

| Ce qu'on voit | La cause probable | La solution |
|---|---|---|
| « The schema must be one of… » ou rien ne se charge dans *Mon espace* | l'espace n'est pas exposé | étape **S3** |
| « Could not find the function womenbusiness… » | `supabase.sql` pas (ou mal) lancé | étape **S2**, puis attendre 1 minute |
| L'e-mail de confirmation n'arrive pas | expéditeur Supabase limité, ou e-mails mal configurés | étape **S6** ; regarder aussi les courriers indésirables |
| Le lien de l'e-mail mène à la page du restaurant | adresse non autorisée | étape **S5** |
| « Les inscriptions sont fermées » | inscriptions désactivées | étape **S4** |
| Le bureau ne voit pas les onglets du bureau | rôle pas encore donné | étape **S8** |
| « La fonction womenbusiness-comptes n'est pas encore installée » en créant un compte | fonction pas encore envoyée | étape **O3** |
| « Could not find the function womenbusiness.admin_evenement » dans *Agenda* | `supabase.sql` à jour pas encore lancé | étape **O1** |
| Pas de bouton « Installer l'application » sur le téléphone | iPhone, ou navigateur autre que Chrome | iPhone : *Partager › Sur l'écran d'accueil* ; sinon menu ⋮ du navigateur |
| « Structure du site » n'apparaît pas dans l'outil | vous n'êtes pas encore super administratrice | étape **O2** |
| « Fonctions Supabase » n'apparaît pas dans l'onglet *Actions* | les fichiers ne sont pas encore sur `main` | étape **G1** |
| Les paiements HelloAsso n'apparaissent pas | fonction, clé ou adresse de notification | étapes **F3** à **F5** (Supabase → *Edge Functions → womenbusiness-helloasso → Logs*) |
| La caméra ne s'ouvre pas pour le pointage | site pas encore en HTTPS | étape **D4** ; en attendant, saisir le code du billet à la main |

## Aperçu et essais

Il n'y a plus de mode démonstration ni de données d'exemple : le site, où qu'il soit ouvert, affiche les vraies données de Supabase.

---

## Annexe A — E-mail « Confirm signup »

```html
<h2>Bienvenue chez Women Business</h2>
<p>Bonjour,</p>
<p>Pour activer votre espace Women Business, confirmez votre adresse e-mail :</p>
<p><a href="{{ .ConfirmationURL }}">Confirmer mon adresse</a></p>
<p>Si vous n'avez pas créé de compte sur women-business971.fr, ignorez simplement ce message.</p>
<p>L'équipe Women Business</p>
```

## Annexe B — E-mail « Reset password » (commun aux sites du projet)

```html
<h2>Nouveau mot de passe</h2>
<p>Bonjour,</p>
<p>Vous avez demandé à changer votre mot de passe. Cliquez sur ce lien pour en choisir un nouveau :</p>
<p><a href="{{ .ConfirmationURL }}">Choisir un nouveau mot de passe</a></p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.</p>
```

## Annexe C — E-mail « Change email address »

```html
<h2>Confirmez votre nouvelle adresse</h2>
<p>Bonjour,</p>
<p>Pour utiliser désormais l'adresse {{ .NewEmail }}, cliquez sur ce lien :</p>
<p><a href="{{ .ConfirmationURL }}">Confirmer ma nouvelle adresse</a></p>
<p>Si vous n'êtes pas à l'origine de cette demande, ignorez ce message.</p>
```
