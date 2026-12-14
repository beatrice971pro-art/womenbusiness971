-- =====================================================================
-- WOMEN BUSINESS — espace « womenbusiness » du projet Supabase « sites-clients »
-- À coller en entier dans Supabase : SQL Editor → New query → Run.
-- On peut le relancer après chaque mise à jour du site : rien n'est effacé.
--
-- Sécurité : les tables ne sont lisibles par personne directement (RLS activé,
-- aucune règle d'accès). Le site passe uniquement par les fonctions ci-dessous,
-- qui vérifient à chaque appel qui est connecté et ce qu'il a le droit de faire.
-- Les identifiants (e-mail + mot de passe) sont communs aux sites du projet ;
-- l'accès à Women Business est donné par la table womenbusiness.membres.
-- =====================================================================

create schema if not exists womenbusiness;
grant usage on schema womenbusiness to anon, authenticated, service_role;

-- ---------- Tables ----------
create table if not exists womenbusiness.membres (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  role text not null default 'adherente' check (role in ('adherente','partenaire','admin')),
  prenom text not null default '', nom text not null default '',
  telephone text not null default '', entreprise text not null default '',
  adhesion text not null default 'non' check (adhesion in ('non','demande','active')),
  formule text not null default '', adhesion_debut date, adhesion_fin date,
  annuaire boolean not null default false, annuaire_le timestamptz,
  pseudo text not null default '', activite text not null default '', presentation text not null default '',
  ville text not null default '', site text not null default '', instagram text not null default '',
  secteurs int[] not null default '{}', affichage jsonb not null default '{}',
  carte_jeton text not null default replace(gen_random_uuid()::text, '-', ''),
  cree_le timestamptz not null default now()
);
create unique index if not exists membres_carte on womenbusiness.membres (carte_jeton);
create unique index if not exists membres_pseudo on womenbusiness.membres (lower(pseudo)) where pseudo <> '';
create index if not exists membres_email on womenbusiness.membres (lower(email));

create table if not exists womenbusiness.partenaires (
  id bigserial primary key,
  user_id uuid unique references womenbusiness.membres(user_id) on delete cascade,
  nom text not null default '', categorie text not null default '', description text not null default '',
  logo text not null default '', site text not null default '', instagram text not null default '',
  telephone text not null default '', adresse text not null default '',
  statut text not null default 'en_attente' check (statut in ('en_attente','publie','masque'))
);
create table if not exists womenbusiness.offres (
  id bigserial primary key,
  partenaire_id bigint references womenbusiness.partenaires(id) on delete cascade, -- vide = offre de l'association
  titre text not null, avantage text not null default '', description text not null default '',
  code text not null default '', lien text not null default '', fin text not null default '',
  active boolean not null default true, cree_le timestamptz not null default now()
);
create table if not exists womenbusiness.billetterie (
  evenement text primary key, lien text not null default '', code text not null default ''
);
create table if not exists womenbusiness.documents (
  id bigserial primary key,
  destinataires text not null check (destinataires in ('adherentes','partenaires','partenaire')),
  partenaire_id bigint references womenbusiness.partenaires(id) on delete cascade,
  categorie text not null default 'autre', titre text not null, description text not null default '',
  lien text not null, evenement text not null default '', cree_le timestamptz not null default now()
);
create table if not exists womenbusiness.secteurs (
  id bigserial primary key, nom text not null
);
create unique index if not exists secteurs_nom on womenbusiness.secteurs (lower(nom));
-- Les événements de l'association (copie de js/events.js, mise à jour quand le bureau ouvre Mon espace)
create table if not exists womenbusiness.evenements (
  id text primary key, titre text not null default '', debut text not null, fin text not null default '',
  billetterie text not null default '', tarif_adherente numeric, gratuit boolean not null default false
);
create table if not exists womenbusiness.achats (
  id bigserial primary key,
  utilisateur uuid references womenbusiness.membres(user_id) on delete set null,
  email text not null, evenement text not null default '',
  type text not null default 'billet' check (type in ('billet','adhesion','autre')),
  libelle text not null default '', montant numeric not null default 0,
  date text not null default to_char((now() at time zone 'America/Guadeloupe')::date, 'YYYY-MM-DD'),
  source text not null default 'manuel', reference text unique,
  presence text not null default 'inscrite' check (presence in ('inscrite','presente','absente')),
  jeton text not null default replace(gen_random_uuid()::text, '-', ''),
  tarif text not null default ''
);
create unique index if not exists achats_jeton on womenbusiness.achats (jeton);
create index if not exists achats_email on womenbusiness.achats (lower(email));
create table if not exists womenbusiness.dons (
  id bigserial primary key,
  utilisateur uuid references womenbusiness.membres(user_id) on delete set null,
  email text not null, montant numeric not null default 0,
  date text not null default to_char((now() at time zone 'America/Guadeloupe')::date, 'YYYY-MM-DD'),
  source text not null default 'manuel', reference text unique
);
create table if not exists womenbusiness.avis (
  id bigserial primary key,
  utilisateur uuid not null references womenbusiness.membres(user_id) on delete cascade,
  evenement text not null, note int not null check (note between 1 and 5),
  commentaire text not null default '', statut text not null default 'publie' check (statut in ('publie','masque')),
  cree_le timestamptz not null default now(),
  unique (utilisateur, evenement)
);
create table if not exists womenbusiness.evenements_partenaires (
  id bigserial primary key,
  partenaire_id bigint not null references womenbusiness.partenaires(id) on delete cascade,
  titre text not null, description text not null default '', debut text not null, fin text not null default '',
  lieu text not null default '', tarif text not null default '', lien text not null default '',
  statut text not null default 'en_attente' check (statut in ('en_attente','publie','refuse')),
  cree_le timestamptz not null default now()
);

-- Formulaires du site (adhésion, inscription, contact, partenariat, candidature aux Awards, lettre d'information)
create table if not exists womenbusiness.demandes (
  id bigserial primary key,
  type text not null check (type in ('adhesion','inscription','contact','partenariat','candidature','newsletter')),
  donnees jsonb not null default '{}', email text not null default '',
  utilisateur uuid references womenbusiness.membres(user_id) on delete set null,
  traite boolean not null default false, cree_le timestamptz not null default now()
);
create index if not exists demandes_date on womenbusiness.demandes (cree_le desc);

-- Agenda modifiable dans l'outil de gestion : la fiche complète de l'événement (sinon, js/events.js fait foi)
alter table womenbusiness.evenements add column if not exists donnees jsonb;
alter table womenbusiness.evenements add column if not exists publie boolean not null default true;
alter table womenbusiness.evenements add column if not exists maj_le timestamptz;

-- Super administratrice : gère la structure du site (comptes du bureau, en-tête et signature, conseil d'administration)
alter table womenbusiness.membres add column if not exists super_admin boolean not null default false;

-- Publications de l'outil de gestion, avec leur public : tout le site, adhérentes, partenaires
create table if not exists womenbusiness.publications (
  id bigserial primary key,
  titre text not null, categorie text not null default 'Actualité', resume text not null default '',
  contenu text not null default '', image text not null default '',
  public_site boolean not null default true, adherentes boolean not null default false, partenaires boolean not null default false,
  a_la_une boolean not null default false, publie boolean not null default true,
  debut timestamptz, fin timestamptz,
  auteur uuid references womenbusiness.membres(user_id) on delete set null,
  cree_le timestamptz not null default now(), maj_le timestamptz not null default now()
);
-- Courriers et documents types préparés par le bureau
create table if not exists womenbusiness.courriers (
  id bigserial primary key,
  modele text not null default 'libre', titre text not null default '', donnees jsonb not null default '{}',
  auteur uuid references womenbusiness.membres(user_id) on delete set null,
  cree_le timestamptz not null default now(), maj_le timestamptz not null default now()
);
-- Réglages de structure (en-tête, signature, conseil d'administration, commissions)
create table if not exists womenbusiness.parametres (
  cle text primary key check (cle in ('association','conseil','commissions')),
  valeur jsonb not null default '{}', maj_le timestamptz not null default now()
);
-- Pièces jointes des documents partagés (le fichier est gardé dans la base, 4 Mo maximum)
create table if not exists womenbusiness.fichiers (
  id bigserial primary key, nom text not null, type text not null default 'application/octet-stream',
  taille int not null default 0, contenu text not null, cree_le timestamptz not null default now()
);
alter table womenbusiness.documents add column if not exists fichier_id bigint references womenbusiness.fichiers(id) on delete set null;

-- Annuaire des partenaires à solliciter (structures, enseignes, institutions) : réservé au bureau, jamais affiché sur le site
create table if not exists womenbusiness.annuaire_partenaires (
  id text primary key, nom text not null, categorie text not null default '', contact text not null default '', fonction text not null default '',
  telephone text not null default '', email text not null default '', adresse text not null default '', soutien text not null default '',
  statut text not null default 'Nouveau – à solliciter', date_contact date, suite text not null default '', observations text not null default '',
  cree_le timestamptz not null default now(), maj_le timestamptz not null default now()
);

-- Personne ne lit ni n'écrit les tables directement : tout passe par les fonctions.
do $$ declare t text; begin
  foreach t in array array['membres','partenaires','offres','billetterie','documents','secteurs','evenements','achats','dons','avis','evenements_partenaires','demandes','publications','courriers','parametres','fichiers','annuaire_partenaires'] loop
    execute format('alter table womenbusiness.%I enable row level security', t);
    execute format('revoke all on womenbusiness.%I from anon, authenticated', t);
  end loop;
end $$;

-- Secteurs d'activité proposés au départ (le bureau les modifie ensuite dans Mon espace)
insert into womenbusiness.secteurs (nom)
select n from unnest(array['Art et artisanat','Beauté et bien-être','Commerce','Communication et digital','Conseil et services aux entreprises',
  'Éducation et formation','Événementiel et tourisme','Finance et assurance','Immobilier','Mode et couture','Restauration et alimentation','Santé','Autre']) n
where not exists (select 1 from womenbusiness.secteurs);

-- ---------- Outils internes ----------
create or replace function womenbusiness._aujourdhui() returns date language sql stable as
$$ select (now() at time zone 'America/Guadeloupe')::date $$;
create or replace function womenbusiness._maintenant() returns text language sql stable as
$$ select to_char(now() at time zone 'America/Guadeloupe', 'YYYY-MM-DD"T"HH24:MI') $$;
create or replace function womenbusiness._jour(d date) returns text language sql immutable as $$ select to_char(d, 'YYYY-MM-DD') $$;
create or replace function womenbusiness._erreur(msg text) returns void language plpgsql as $$ begin raise exception '%', msg using errcode = 'P0001'; end $$;
create or replace function womenbusiness._txt(v jsonb, k text, mx int default 300) returns text language sql immutable as
$$ select left(btrim(coalesce(v ->> k, '')), mx) $$;
create or replace function womenbusiness._lien(s text) returns text language plpgsql as $$
begin
  s := left(btrim(coalesce(s, '')), 500);
  if s <> '' and s !~* '^https?://' then perform womenbusiness._erreur('Les liens doivent commencer par https://'); end if;
  return s;
end $$;
create or replace function womenbusiness._date_ok(s text) returns boolean language sql immutable as
$$ select coalesce(s, '') ~ '^\d{4}-\d{2}-\d{2}$' $$;
create or replace function womenbusiness._email_ok(s text) returns boolean language sql immutable as
$$ select coalesce(s, '') ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' $$;

create or replace function womenbusiness._actif(m womenbusiness.membres) returns boolean language sql stable as
$$ select m.user_id is not null and (m.role = 'admin' or (m.adhesion = 'active' and m.adhesion_fin is not null and m.adhesion_fin >= womenbusiness._aujourdhui())) $$;

create or replace function womenbusiness._moi() returns womenbusiness.membres language sql stable security definer set search_path = womenbusiness, public as
$$ select * from womenbusiness.membres where user_id = auth.uid() $$;

create or replace function womenbusiness._exiger(roles text[] default null) returns womenbusiness.membres
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  select * into m from womenbusiness.membres where user_id = auth.uid();
  if m.user_id is null then perform womenbusiness._erreur('Connectez-vous pour continuer.'); end if;
  if roles is not null and not (m.role = any(roles)) then perform womenbusiness._erreur('Accès réservé.'); end if;
  return m;
end $$;

create or replace function womenbusiness._affichage(m womenbusiness.membres) returns jsonb language sql immutable as
$$ select '{"nom":"complet","email":true,"telephone":false,"entreprise":true,"secteurs":true,"ville":true,"presentation":true,"site":true,"instagram":true}'::jsonb || coalesce(m.affichage, '{}'::jsonb) $$;
create or replace function womenbusiness._nom_affiche(m womenbusiness.membres) returns text language sql immutable as $$
  select case when womenbusiness._affichage(m) ->> 'nom' = 'pseudo' and m.pseudo <> '' then m.pseudo
              when womenbusiness._affichage(m) ->> 'nom' = 'prenom' then m.prenom
              else btrim(m.prenom || ' ' || m.nom) end $$;
create or replace function womenbusiness._nom_court(prenom text, nom text) returns text language sql immutable as
$$ select coalesce(prenom, '') || case when coalesce(nom, '') <> '' then ' ' || upper(left(nom, 1)) || '.' else '' end $$;

create or replace function womenbusiness._ev(eid text) returns womenbusiness.evenements language sql stable as
$$ select * from womenbusiness.evenements where id = eid $$;
create or replace function womenbusiness._passe(e womenbusiness.evenements) returns boolean language sql stable as
$$ select e.id is not null and coalesce(nullif(e.fin, ''), e.debut) < womenbusiness._maintenant() $$;

create or replace function womenbusiness._profil(m womenbusiness.membres) returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare p jsonb; conf boolean;
begin
  if m.user_id is null then return null; end if;
  select email_confirmed_at is not null into conf from auth.users where id = m.user_id;
  p := jsonb_build_object('id', m.user_id, 'email', m.email, 'role', m.role, 'prenom', m.prenom, 'nom', m.nom,
    'telephone', m.telephone, 'entreprise', m.entreprise, 'adhesion', m.adhesion, 'formule', m.formule,
    'adhesionDebut', womenbusiness._jour(m.adhesion_debut), 'adhesionFin', womenbusiness._jour(m.adhesion_fin),
    'adhesionActive', womenbusiness._actif(m), 'annuaire', m.annuaire, 'activite', m.activite, 'presentation', m.presentation,
    'ville', m.ville, 'site', m.site, 'instagram', m.instagram, 'pseudo', m.pseudo, 'secteurs', to_jsonb(m.secteurs),
    'affichage', womenbusiness._affichage(m), 'emailConfirme', coalesce(conf, false), 'superAdmin', m.role = 'admin' and m.super_admin,
    'carteJeton', case when m.role = 'adherente' then m.carte_jeton end);
  if m.role = 'partenaire' then
    p := p || jsonb_build_object('partenaire', (select to_jsonb(x) - 'user_id' || jsonb_build_object('utilisateur_id', x.user_id) from womenbusiness.partenaires x where x.user_id = m.user_id));
  end if;
  return p;
end $$;

-- Chaque cotisation vaut un an à partir du paiement ; payée avant la fin de la période en cours, elle la prolonge d'un an.
create or replace function womenbusiness._appliquer_cotisations(uid uuid) returns void
language plpgsql security definer set search_path = womenbusiness, public as $$
declare a record; d date; deb date; fin date; m womenbusiness.membres;
begin
  for a in select date from womenbusiness.achats where utilisateur = uid and type = 'adhesion' order by date loop
    d := left(a.date, 10)::date;
    if fin is not null and d <= fin then fin := (fin + interval '1 year')::date; else deb := d; fin := (d + interval '1 year')::date; end if;
  end loop;
  select * into m from womenbusiness.membres where user_id = uid;
  if fin is null or m.user_id is null or m.role <> 'adherente' or fin < womenbusiness._aujourdhui() then return; end if;
  if m.adhesion = 'active' and m.adhesion_fin is not null and m.adhesion_fin >= fin then return; end if;
  update womenbusiness.membres set adhesion = 'active', adhesion_debut = deb, adhesion_fin = fin where user_id = uid;
end $$;

-- Achats et dons faits avec la même adresse (confirmée par Supabase à l'inscription) : rattachés au compte
create or replace function womenbusiness._rattacher(uid uuid) returns void
language plpgsql security definer set search_path = womenbusiness, public as $$
declare em text;
begin
  select lower(email) into em from auth.users where id = uid and email_confirmed_at is not null;
  if em is null then return; end if;
  update womenbusiness.achats set utilisateur = uid where utilisateur is null and lower(email) = em;
  update womenbusiness.dons set utilisateur = uid where utilisateur is null and lower(email) = em;
  perform womenbusiness._appliquer_cotisations(uid);
end $$;

create or replace function womenbusiness._offres_de(pid bigint, toutes boolean default false) returns jsonb language sql stable as $$
  select coalesce(jsonb_agg(to_jsonb(o) order by o.cree_le desc), '[]'::jsonb) from womenbusiness.offres o
  where (o.partenaire_id is not distinct from pid)
    and (toutes or (o.active and (o.fin = '' or o.fin >= womenbusiness._jour(womenbusiness._aujourdhui())))) $$;

-- =====================================================================
-- Fonctions appelées par le site (une par action)
-- =====================================================================
create or replace function womenbusiness.sante() returns jsonb language sql stable as $$ select '{"ok":true,"mode":"supabase"}'::jsonb $$;

-- Mon compte : crée la fiche à la première connexion (avec les informations saisies à l'inscription)
create or replace function womenbusiness.moi() returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; u record; typ text;
begin
  if auth.uid() is null then return jsonb_build_object('utilisateur', null); end if;
  select id, lower(email) as email, coalesce(raw_user_meta_data, '{}'::jsonb) as meta, email_confirmed_at into u from auth.users where id = auth.uid();
  select * into m from womenbusiness.membres where user_id = auth.uid();
  if m.user_id is null then
    typ := case when u.meta ->> 'type' = 'partenaire' then 'partenaire' else 'adherente' end; -- jamais « admin » par l'inscription
    insert into womenbusiness.membres (user_id, email, role, prenom, nom, telephone, entreprise)
    values (auth.uid(), coalesce(u.email, ''), typ, left(coalesce(u.meta ->> 'prenom', ''), 80), left(coalesce(u.meta ->> 'nom', ''), 80),
            left(coalesce(u.meta ->> 'telephone', ''), 30), left(coalesce(u.meta ->> 'entreprise', ''), 120))
    returning * into m;
    if typ = 'partenaire' then
      insert into womenbusiness.partenaires (user_id, nom, telephone) values (auth.uid(), m.entreprise, m.telephone) on conflict (user_id) do nothing;
    end if;
  elsif m.email <> coalesce(u.email, '') then
    update womenbusiness.membres set email = coalesce(u.email, '') where user_id = auth.uid() returning * into m;
  end if;
  perform womenbusiness._rattacher(auth.uid());
  select * into m from womenbusiness.membres where user_id = auth.uid();
  return jsonb_build_object('utilisateur', womenbusiness._profil(m));
end $$;

create or replace function womenbusiness.maj_profil(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; aff jsonb := '{}'; k text; sect int[]; ps text; a jsonb;
begin
  m := womenbusiness._exiger();
  if m.role = 'adherente' and d ? 'annuaire' then
    a := coalesce(d -> 'affichage', '{}');
    aff := jsonb_build_object('nom', case when a ->> 'nom' in ('complet','prenom','pseudo') then a ->> 'nom' else 'complet' end);
    foreach k in array array['email','telephone','entreprise','secteurs','ville','presentation','site','instagram'] loop
      aff := aff || jsonb_build_object(k, coalesce((a ->> k)::boolean, false));
    end loop;
    ps := womenbusiness._txt(d, 'pseudo', 40);
    if aff ->> 'nom' = 'pseudo' and ps = '' then perform womenbusiness._erreur('Choisissez un pseudo pour l''afficher dans l''annuaire.'); end if;
    if ps <> '' and exists (select 1 from womenbusiness.membres where lower(pseudo) = lower(ps) and user_id <> m.user_id) then perform womenbusiness._erreur('Ce pseudo est déjà pris.'); end if;
    select coalesce(array_agg(s.id::int), '{}') into sect from (
      select distinct x::int as id from jsonb_array_elements_text(coalesce(d -> 'secteurs', '[]')) x where x ~ '^\d+$') s
      where exists (select 1 from womenbusiness.secteurs where id = s.id);
    if array_length(sect, 1) > 5 then sect := sect[1:5]; end if;
    update womenbusiness.membres set pseudo = ps, affichage = aff, secteurs = sect,
      activite = womenbusiness._txt(d, 'activite', 80), presentation = womenbusiness._txt(d, 'presentation', 600), ville = womenbusiness._txt(d, 'ville', 80),
      site = womenbusiness._lien(d ->> 'site'), instagram = womenbusiness._lien(d ->> 'instagram'),
      annuaire_le = case when (d ->> 'annuaire')::boolean and not annuaire then now() when not (d ->> 'annuaire')::boolean then null else annuaire_le end,
      annuaire = coalesce((d ->> 'annuaire')::boolean, false)
    where user_id = m.user_id;
  end if;
  update womenbusiness.membres set prenom = womenbusiness._txt(d, 'prenom', 80), nom = womenbusiness._txt(d, 'nom', 80),
    telephone = womenbusiness._txt(d, 'telephone', 30), entreprise = womenbusiness._txt(d, 'entreprise', 120)
  where user_id = m.user_id returning * into m;
  return jsonb_build_object('utilisateur', womenbusiness._profil(m));
end $$;

create or replace function womenbusiness.demander_adhesion(formule text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['adherente']);
  if not womenbusiness._actif(m) then
    update womenbusiness.membres set adhesion = 'demande', formule = left(coalesce(demander_adhesion.formule, ''), 80) where user_id = m.user_id returning * into m;
  end if;
  return jsonb_build_object('utilisateur', womenbusiness._profil(m));
end $$;

-- Supprimer son compte Women Business (l'identifiant de connexion reste : il peut servir à un autre site du projet)
create or replace function womenbusiness.supprimer_compte() returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  if m.role = 'admin' and (select count(*) from womenbusiness.membres where role = 'admin') < 2 then
    perform womenbusiness._erreur('Vous êtes la seule administratrice : nommez-en une autre avant de supprimer votre compte.');
  end if;
  delete from womenbusiness.membres where user_id = m.user_id;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Partenaires, offres, billetterie ----------
create or replace function womenbusiness.partenaires_publics() returns jsonb language sql stable security definer set search_path = womenbusiness, public as $$
  select jsonb_build_object('partenaires', coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom, 'categorie', categorie, 'logo', logo, 'site', site) order by nom), '[]'))
  from womenbusiness.partenaires where statut = 'publie' $$;

create or replace function womenbusiness.espace() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  if not (womenbusiness._actif(m) or (m.role = 'partenaire' and exists (select 1 from womenbusiness.partenaires where user_id = m.user_id and statut = 'publie'))) then
    return '{"acces":false}'::jsonb;
  end if;
  return jsonb_build_object('acces', true,
    'partenaires', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nom', p.nom, 'categorie', p.categorie, 'description', p.description, 'logo', p.logo,
        'site', p.site, 'instagram', p.instagram, 'telephone', p.telephone, 'adresse', p.adresse, 'offres', womenbusiness._offres_de(p.id)) order by p.nom), '[]')
      from womenbusiness.partenaires p where p.statut = 'publie'),
    'association', womenbusiness._offres_de(null));
end $$;

create or replace function womenbusiness.billetterie() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  if not coalesce(womenbusiness._actif(womenbusiness._moi()), false) then return '{"acces":false,"liens":{}}'::jsonb; end if;
  return jsonb_build_object('acces', true, 'liens', (select coalesce(jsonb_object_agg(evenement, jsonb_build_object('lien', lien, 'code', code)), '{}') from womenbusiness.billetterie where lien <> ''));
end $$;

create or replace function womenbusiness.maj_fiche(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; lg text := coalesce(d ->> 'logo', '');
begin
  m := womenbusiness._exiger(array['partenaire']);
  if womenbusiness._txt(d, 'nom', 120) = '' then perform womenbusiness._erreur('Indiquez le nom de votre entreprise.'); end if;
  if lg <> '' and not (lg ~* '^https://' or (lg ~* '^data:image/(png|jpeg|webp);base64,[a-z0-9+/=]+$' and length(lg) < 400000)) then
    perform womenbusiness._erreur('Logo : image PNG, JPEG ou WebP de moins de 300 Ko.');
  end if;
  update womenbusiness.partenaires set nom = womenbusiness._txt(d, 'nom', 120), categorie = womenbusiness._txt(d, 'categorie', 60),
    description = womenbusiness._txt(d, 'description', 1500), logo = lg, site = womenbusiness._lien(d ->> 'site'), instagram = womenbusiness._lien(d ->> 'instagram'),
    telephone = womenbusiness._txt(d, 'telephone', 30), adresse = womenbusiness._txt(d, 'adresse', 200)
  where user_id = m.user_id;
  return jsonb_build_object('utilisateur', womenbusiness._profil(m));
end $$;

create or replace function womenbusiness._mon_partenaire(m womenbusiness.membres) returns bigint language sql stable security definer set search_path = womenbusiness, public as
$$ select id from womenbusiness.partenaires where user_id = m.user_id $$;

create or replace function womenbusiness.mes_offres() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['partenaire','admin']);
  if m.role = 'admin' then return jsonb_build_object('offres', womenbusiness._offres_de(null, true)); end if;
  return jsonb_build_object('offres', coalesce(womenbusiness._offres_de(womenbusiness._mon_partenaire(m), true), '[]'));
end $$;

create or replace function womenbusiness._champs_offre(d jsonb) returns womenbusiness.offres language plpgsql as $$
declare o womenbusiness.offres;
begin
  o.titre := womenbusiness._txt(d, 'titre', 120); o.avantage := womenbusiness._txt(d, 'avantage', 60);
  o.description := womenbusiness._txt(d, 'description', 1000); o.code := womenbusiness._txt(d, 'code', 60);
  o.lien := womenbusiness._lien(d ->> 'lien'); o.fin := womenbusiness._txt(d, 'fin', 10);
  o.active := coalesce((d ->> 'active')::boolean, true);
  if o.titre = '' then perform womenbusiness._erreur('Donnez un titre à l''offre.'); end if;
  if o.fin <> '' and not womenbusiness._date_ok(o.fin) then perform womenbusiness._erreur('Date de fin invalide.'); end if;
  return o;
end $$;

create or replace function womenbusiness.creer_offre(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; o womenbusiness.offres; r womenbusiness.offres;
begin
  m := womenbusiness._exiger(array['partenaire','admin']);
  o := womenbusiness._champs_offre(d);
  insert into womenbusiness.offres (partenaire_id, titre, avantage, description, code, lien, fin, active)
  values (case when m.role = 'admin' then null else womenbusiness._mon_partenaire(m) end, o.titre, o.avantage, o.description, o.code, o.lien, o.fin, o.active)
  returning * into r;
  return jsonb_build_object('offre', to_jsonb(r));
end $$;

create or replace function womenbusiness._offre_a_moi(m womenbusiness.membres, oid bigint) returns void
language plpgsql security definer set search_path = womenbusiness, public as $$
declare o womenbusiness.offres;
begin
  select * into o from womenbusiness.offres where id = oid;
  if o.id is null then perform womenbusiness._erreur('Offre introuvable.'); end if;
  if m.role <> 'admin' and o.partenaire_id is distinct from womenbusiness._mon_partenaire(m) then perform womenbusiness._erreur('Cette offre ne vous appartient pas.'); end if;
end $$;

create or replace function womenbusiness.maj_offre(oid bigint, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; o womenbusiness.offres; r womenbusiness.offres;
begin
  m := womenbusiness._exiger(array['partenaire','admin']);
  perform womenbusiness._offre_a_moi(m, oid);
  o := womenbusiness._champs_offre(d);
  update womenbusiness.offres set titre = o.titre, avantage = o.avantage, description = o.description, code = o.code, lien = o.lien, fin = o.fin, active = o.active
  where id = oid returning * into r;
  return jsonb_build_object('offre', to_jsonb(r));
end $$;

create or replace function womenbusiness.supprimer_offre(oid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['partenaire','admin']);
  perform womenbusiness._offre_a_moi(m, oid);
  delete from womenbusiness.offres where id = oid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Administration (bureau) ----------
create or replace function womenbusiness.admin_donnees() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object(
    'utilisateurs', (select coalesce(jsonb_agg(jsonb_build_object('id', m.user_id, 'email', m.email, 'role', m.role, 'prenom', m.prenom, 'nom', m.nom,
        'telephone', m.telephone, 'entreprise', m.entreprise, 'adhesion', m.adhesion, 'formule', m.formule,
        'ville', m.ville, 'activite', m.activite, 'pseudo', m.pseudo, 'presentation', m.presentation, 'site', m.site, 'instagram', m.instagram,
        'adhesionDebut', womenbusiness._jour(m.adhesion_debut), 'adhesionFin', womenbusiness._jour(m.adhesion_fin), 'annuaire', m.annuaire,
        'emailConfirme', u.email_confirmed_at is not null, 'creeLe', m.cree_le,
        'superAdmin', m.role = 'admin' and m.super_admin, 'derniereConnexion', u.last_sign_in_at) order by m.cree_le desc), '[]')
      from womenbusiness.membres m left join auth.users u on u.id = m.user_id),
    'evenementsPartenaires', (select coalesce(jsonb_agg(to_jsonb(e) || jsonb_build_object('partenaire', p.nom) order by e.statut = 'en_attente' desc, e.debut desc), '[]')
      from womenbusiness.evenements_partenaires e join womenbusiness.partenaires p on p.id = e.partenaire_id),
    'partenaires', (select coalesce(jsonb_agg(to_jsonb(p) - 'user_id' || jsonb_build_object('utilisateur_id', p.user_id, 'email', m.email, 'offres', womenbusiness._offres_de(p.id, true)) order by p.nom), '[]')
      from womenbusiness.partenaires p left join womenbusiness.membres m on m.user_id = p.user_id),
    'billetterie', (select coalesce(jsonb_agg(to_jsonb(b)), '[]') from womenbusiness.billetterie b));
end $$;

create or replace function womenbusiness.admin_utilisateur(uid uuid, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare c womenbusiness.membres; ad text; deb date; fin date;
begin
  perform womenbusiness._exiger(array['admin']);
  select * into c from womenbusiness.membres where user_id = uid;
  if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
  ad := case when d ->> 'adhesion' in ('non','demande','active') then d ->> 'adhesion' else c.adhesion end;
  deb := c.adhesion_debut; fin := c.adhesion_fin;
  if d ? 'adhesionDebut' and not womenbusiness._date_ok(d ->> 'adhesionDebut') then perform womenbusiness._erreur('Date de début invalide.'); end if;
  if d ? 'adhesionFin' and not womenbusiness._date_ok(d ->> 'adhesionFin') then perform womenbusiness._erreur('Date de fin invalide.'); end if;
  if ad = 'active' then
    if womenbusiness._date_ok(d ->> 'adhesionDebut') then deb := (d ->> 'adhesionDebut')::date; fin := (deb + interval '1 year')::date;
    elsif c.adhesion <> 'active' or fin is null or fin < womenbusiness._aujourdhui() then deb := womenbusiness._aujourdhui(); fin := (deb + interval '1 year')::date; end if;
    if womenbusiness._date_ok(d ->> 'adhesionFin') then fin := (d ->> 'adhesionFin')::date; end if;
    if deb is not null and fin < deb then perform womenbusiness._erreur('La fin doit être après le début.'); end if;
  end if;
  update womenbusiness.membres set adhesion = ad, adhesion_debut = deb, adhesion_fin = fin where user_id = uid;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_partenaire(pid bigint, statut text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  if admin_partenaire.statut not in ('en_attente','publie','masque') then perform womenbusiness._erreur('Statut inconnu.'); end if;
  update womenbusiness.partenaires p set statut = admin_partenaire.statut where p.id = pid;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_billetterie(evenement text, lien text, code text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
#variable_conflict use_column
begin
  perform womenbusiness._exiger(array['admin']);
  if coalesce(admin_billetterie.evenement, '') !~ '^[a-z0-9-]+$' then perform womenbusiness._erreur('Événement inconnu.'); end if;
  insert into womenbusiness.billetterie as b (evenement, lien, code) values (admin_billetterie.evenement, womenbusiness._lien(admin_billetterie.lien), left(btrim(coalesce(admin_billetterie.code, '')), 60))
  on conflict (evenement) do update set lien = excluded.lien, code = excluded.code;
  return '{"ok":true}'::jsonb;
end $$;

-- Le bureau tient à jour la copie des événements (appelé automatiquement à l'ouverture de Mon espace)
create or replace function womenbusiness.sync_evenements(liste jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare e jsonb;
begin
  perform womenbusiness._exiger(array['admin']);
  for e in select * from jsonb_array_elements(coalesce(liste, '[]')) loop
    continue when coalesce(e ->> 'id', '') !~ '^[a-z0-9-]+$' or coalesce(e ->> 'debut', '') = '';
    insert into womenbusiness.evenements (id, titre, debut, fin, billetterie, tarif_adherente, gratuit)
    values (e ->> 'id', left(coalesce(e ->> 'titre', ''), 200), left(e ->> 'debut', 16), left(coalesce(e ->> 'fin', ''), 16), left(coalesce(e ->> 'billetterie', ''), 500),
      nullif(e ->> 'tarifAdherente', '')::numeric, coalesce((e ->> 'gratuit')::boolean, false))
    on conflict (id) do update set titre = excluded.titre, debut = excluded.debut, fin = excluded.fin, billetterie = excluded.billetterie,
      tarif_adherente = excluded.tarif_adherente, gratuit = excluded.gratuit
      where womenbusiness.evenements.donnees is null; -- un événement modifié dans l'outil de gestion n'est plus écrasé par js/events.js
  end loop;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Annuaire, secteurs, documents ----------
create or replace function womenbusiness.annuaire() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare me womenbusiness.membres;
begin
  me := womenbusiness._exiger();
  if not womenbusiness._actif(me) then return '{"acces":false,"membres":[]}'::jsonb; end if;
  return jsonb_build_object('acces', true, 'membres', (
    select coalesce(jsonb_agg(f order by f ->> 'nom'), '[]') from (
      select jsonb_strip_nulls(jsonb_build_object('id', m.user_id, 'nom', womenbusiness._nom_affiche(m), 'pseudo', womenbusiness._affichage(m) ->> 'nom' = 'pseudo',
        'email', case when (womenbusiness._affichage(m) ->> 'email')::boolean then m.email end,
        'telephone', case when (womenbusiness._affichage(m) ->> 'telephone')::boolean and m.telephone <> '' then m.telephone end,
        'entreprise', case when (womenbusiness._affichage(m) ->> 'entreprise')::boolean then m.entreprise end,
        'activite', case when (womenbusiness._affichage(m) ->> 'entreprise')::boolean then m.activite end,
        'secteurs', case when (womenbusiness._affichage(m) ->> 'secteurs')::boolean then
          (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'nom', s.nom)), '[]') from womenbusiness.secteurs s where s.id = any(m.secteurs)) end,
        'ville', case when (womenbusiness._affichage(m) ->> 'ville')::boolean and m.ville <> '' then m.ville end,
        'presentation', case when (womenbusiness._affichage(m) ->> 'presentation')::boolean and m.presentation <> '' then m.presentation end,
        'site', case when (womenbusiness._affichage(m) ->> 'site')::boolean and m.site <> '' then m.site end,
        'instagram', case when (womenbusiness._affichage(m) ->> 'instagram')::boolean and m.instagram <> '' then m.instagram end)) as f
      from womenbusiness.membres m
      where m.role = 'adherente' and m.annuaire and m.adhesion = 'active' and m.adhesion_fin >= womenbusiness._aujourdhui()) t));
end $$;

create or replace function womenbusiness.secteurs() returns jsonb language sql stable security definer set search_path = womenbusiness, public as
$$ select jsonb_build_object('secteurs', coalesce(jsonb_agg(jsonb_build_object('id', id, 'nom', nom) order by lower(nom)), '[]')) from womenbusiness.secteurs $$;

create or replace function womenbusiness.creer_secteur(nom text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare n text := left(btrim(coalesce(creer_secteur.nom, '')), 60);
begin
  perform womenbusiness._exiger(array['admin']);
  if n = '' then perform womenbusiness._erreur('Indiquez le nom du secteur.'); end if;
  if exists (select 1 from womenbusiness.secteurs s where lower(s.nom) = lower(n)) then perform womenbusiness._erreur('Ce secteur existe déjà.'); end if;
  insert into womenbusiness.secteurs (nom) values (n);
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.maj_secteur(sid bigint, nom text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare n text := left(btrim(coalesce(maj_secteur.nom, '')), 60);
begin
  perform womenbusiness._exiger(array['admin']);
  if n = '' then perform womenbusiness._erreur('Indiquez le nom du secteur.'); end if;
  if exists (select 1 from womenbusiness.secteurs s where lower(s.nom) = lower(n) and s.id <> sid) then perform womenbusiness._erreur('Ce secteur existe déjà.'); end if;
  update womenbusiness.secteurs s set nom = n where s.id = sid;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.supprimer_secteur(sid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.secteurs where id = sid;
  update womenbusiness.membres set secteurs = array_remove(secteurs, sid::int) where sid::int = any(secteurs); -- retiré aussi des fiches
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness._doc(d womenbusiness.documents) returns jsonb language sql stable as $$
  select to_jsonb(d) || jsonb_build_object('fichier', (select jsonb_build_object('nom', f.nom, 'type', f.type, 'taille', f.taille) from womenbusiness.fichiers f where f.id = d.fichier_id)) $$;

-- Qui peut voir un document : le bureau, les partenaires concernés, les adhérentes à jour
create or replace function womenbusiness._doc_visible(m womenbusiness.membres, d womenbusiness.documents) returns boolean
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  if m.role = 'admin' then return true; end if;
  if m.role = 'partenaire' then
    return d.destinataires = 'partenaires' or (d.destinataires = 'partenaire' and d.partenaire_id = womenbusiness._mon_partenaire(m));
  end if;
  return d.destinataires = 'adherentes' and womenbusiness._actif(m);
end $$;

create or replace function womenbusiness.documents() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  if m.role = 'admin' then
    return jsonb_build_object('documents', (select coalesce(jsonb_agg(womenbusiness._doc(d) || jsonb_build_object('partenaire_nom', p.nom) order by d.cree_le desc), '[]')
      from womenbusiness.documents d left join womenbusiness.partenaires p on p.id = d.partenaire_id));
  elsif m.role = 'partenaire' then
    return jsonb_build_object('documents', (select coalesce(jsonb_agg(womenbusiness._doc(d) order by d.cree_le desc), '[]') from womenbusiness.documents d
      where d.destinataires = 'partenaires' or (d.destinataires = 'partenaire' and d.partenaire_id = womenbusiness._mon_partenaire(m))));
  elsif not womenbusiness._actif(m) then
    return '{"documents":[]}'::jsonb;
  end if;
  return jsonb_build_object('documents', (select coalesce(jsonb_agg(womenbusiness._doc(d) order by d.cree_le desc), '[]') from womenbusiness.documents d where d.destinataires = 'adherentes'));
end $$;

drop function if exists womenbusiness._champs_document(jsonb);
create or replace function womenbusiness._champs_document(d jsonb, avec_fichier boolean default false) returns womenbusiness.documents language plpgsql as $$
declare r womenbusiness.documents;
begin
  r.destinataires := d ->> 'destinataires';
  if coalesce(r.destinataires, '') not in ('adherentes','partenaires','partenaire') then perform womenbusiness._erreur('Choisissez à qui s''adresse le document.'); end if;
  if r.destinataires = 'partenaire' then
    r.partenaire_id := nullif(d ->> 'partenaire_id', '')::bigint;
    if r.partenaire_id is null or not exists (select 1 from womenbusiness.partenaires where id = r.partenaire_id) then perform womenbusiness._erreur('Choisissez le partenaire concerné.'); end if;
  end if;
  r.categorie := case when d ->> 'categorie' in ('support','replay','kit','bilan','convention','autre') then d ->> 'categorie' else 'autre' end;
  r.titre := womenbusiness._txt(d, 'titre', 150); r.description := womenbusiness._txt(d, 'description', 600);
  r.lien := womenbusiness._lien(d ->> 'lien'); r.evenement := womenbusiness._txt(d, 'evenement', 60);
  if r.titre = '' then perform womenbusiness._erreur('Donnez un titre au document.'); end if;
  if r.lien = '' and not avec_fichier then perform womenbusiness._erreur('Joignez un fichier ou indiquez un lien (Google Drive, YouTube, Dropbox…).'); end if;
  return r;
end $$;

-- Enregistre une pièce jointe envoyée par l'outil : f = { nom, type, data (contenu en base64) }
create or replace function womenbusiness._fichier(f jsonb) returns bigint
language plpgsql security definer set search_path = womenbusiness, public as $$
declare fid bigint; dt text;
begin
  if f is null or jsonb_typeof(f) <> 'object' then return null; end if;
  dt := coalesce(f ->> 'data', '');
  if dt = '' or dt !~ '^[A-Za-z0-9+/=]+$' then perform womenbusiness._erreur('Fichier illisible.'); end if;
  if length(dt) > 5600000 then perform womenbusiness._erreur('Fichier trop lourd (4 Mo maximum) : partagez plutôt un lien Google Drive.'); end if;
  insert into womenbusiness.fichiers (nom, type, taille, contenu)
  values (coalesce(nullif(womenbusiness._txt(f, 'nom', 150), ''), 'document'),
          coalesce(nullif(womenbusiness._txt(f, 'type', 100), ''), 'application/octet-stream'),
          (length(dt) * 3 / 4)::int, dt)
  returning id into fid;
  return fid;
end $$;

create or replace function womenbusiness.creer_document(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare r womenbusiness.documents; fid bigint;
begin
  perform womenbusiness._exiger(array['admin']);
  r := womenbusiness._champs_document(d, d -> 'fichier' is not null and jsonb_typeof(d -> 'fichier') = 'object');
  fid := womenbusiness._fichier(d -> 'fichier');
  insert into womenbusiness.documents (destinataires, partenaire_id, categorie, titre, description, lien, evenement, fichier_id)
  values (r.destinataires, r.partenaire_id, r.categorie, r.titre, r.description, r.lien, r.evenement, fid);
  return '{"ok":true}'::jsonb;
end $$;

-- d.fichier : nouvelle pièce jointe (remplace l'ancienne) ; d.retirerFichier = true : enlève la pièce jointe
create or replace function womenbusiness.maj_document(did bigint, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare r womenbusiness.documents; ancien womenbusiness.documents; fid bigint; nouveau boolean;
begin
  perform womenbusiness._exiger(array['admin']);
  select * into ancien from womenbusiness.documents where id = did;
  if ancien.id is null then perform womenbusiness._erreur('Document introuvable.'); end if;
  nouveau := d -> 'fichier' is not null and jsonb_typeof(d -> 'fichier') = 'object';
  fid := case when nouveau then null when coalesce((d ->> 'retirerFichier')::boolean, false) then null else ancien.fichier_id end;
  r := womenbusiness._champs_document(d, nouveau or fid is not null);
  if nouveau then fid := womenbusiness._fichier(d -> 'fichier'); end if;
  update womenbusiness.documents set destinataires = r.destinataires, partenaire_id = r.partenaire_id, categorie = r.categorie, titre = r.titre,
    description = r.description, lien = r.lien, evenement = r.evenement, fichier_id = fid where id = did;
  if ancien.fichier_id is not null and ancien.fichier_id is distinct from fid then delete from womenbusiness.fichiers where id = ancien.fichier_id; end if;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.supprimer_document(did bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare fid bigint;
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.documents where id = did returning fichier_id into fid;
  if fid is not null then delete from womenbusiness.fichiers where id = fid; end if;
  return '{"ok":true}'::jsonb;
end $$;

-- Télécharger la pièce jointe d'un document (mêmes droits que la liste des documents)
create or replace function womenbusiness.document_fichier(did bigint) returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; d womenbusiness.documents; f womenbusiness.fichiers;
begin
  m := womenbusiness._exiger();
  select * into d from womenbusiness.documents where id = did;
  if d.id is null or not womenbusiness._doc_visible(m, d) then perform womenbusiness._erreur('Document introuvable.'); end if;
  select * into f from womenbusiness.fichiers where id = d.fichier_id;
  if f.id is null then perform womenbusiness._erreur('Ce document n''a pas de pièce jointe.'); end if;
  return jsonb_build_object('nom', f.nom, 'type', f.type, 'data', f.contenu);
end $$;

-- ---------- Achats, dons, participations, avis ----------
create or replace function womenbusiness.mes_achats() returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  perform womenbusiness._rattacher(m.user_id);
  return jsonb_build_object(
    'achats', (select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'evenement', a.evenement, 'type', a.type, 'libelle', a.libelle, 'montant', a.montant,
        'date', a.date, 'presence', a.presence, 'tarif', a.tarif, 'jeton', case when a.type = 'billet' then a.jeton end) order by a.date desc, a.id desc), '[]')
      from womenbusiness.achats a where a.utilisateur = m.user_id),
    'dons', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'montant', d.montant, 'date', d.date) order by d.date desc), '[]') from womenbusiness.dons d where d.utilisateur = m.user_id),
    'avis', (select coalesce(jsonb_agg(jsonb_build_object('evenement', v.evenement, 'note', v.note, 'commentaire', v.commentaire, 'statut', v.statut)), '[]') from womenbusiness.avis v where v.utilisateur = m.user_id),
    'emailConfirme', true);
end $$;

create or replace function womenbusiness.donner_avis(evenement text, note int, commentaire text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
#variable_conflict use_column
declare m womenbusiness.membres; e womenbusiness.evenements;
begin
  m := womenbusiness._exiger();
  e := womenbusiness._ev(donner_avis.evenement);
  if not (womenbusiness._passe(e) and exists (select 1 from womenbusiness.achats a where a.utilisateur = m.user_id and a.evenement = donner_avis.evenement and a.presence <> 'absente')) then
    perform womenbusiness._erreur('Vous pourrez donner votre avis après l''événement, si vous y avez participé.');
  end if;
  if donner_avis.note is null or donner_avis.note not between 1 and 5 then perform womenbusiness._erreur('Choisissez une note de 1 à 5.'); end if;
  insert into womenbusiness.avis as v (utilisateur, evenement, note, commentaire) values (m.user_id, donner_avis.evenement, donner_avis.note, left(btrim(coalesce(donner_avis.commentaire, '')), 1000))
  on conflict (utilisateur, evenement) do update set note = excluded.note, commentaire = excluded.commentaire, cree_le = now();
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.supprimer_avis(evenement text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  delete from womenbusiness.avis v where v.utilisateur = m.user_id and v.evenement = supprimer_avis.evenement;
  return '{"ok":true}'::jsonb;
end $$;

-- Avis publiés sur un événement : visibles de tous, signés du prénom (ou du pseudo choisi)
create or replace function womenbusiness.avis_evenement(evenement text) returns jsonb
language sql stable security definer set search_path = womenbusiness, public as $$
  with l as (select v.note, v.commentaire, to_char(v.cree_le, 'YYYY-MM-DD') as date,
      case when womenbusiness._affichage(m) ->> 'nom' = 'pseudo' and m.pseudo <> '' then m.pseudo else m.prenom end as auteur, v.cree_le
    from womenbusiness.avis v join womenbusiness.membres m on m.user_id = v.utilisateur
    where v.evenement = avis_evenement.evenement and v.statut = 'publie')
  select jsonb_build_object('avis', coalesce((select jsonb_agg(jsonb_build_object('note', note, 'commentaire', commentaire, 'date', date, 'auteur', auteur) order by cree_le desc) from l), '[]'),
    'moyenne', (select round(avg(note)::numeric, 1) from l)) $$;

create or replace function womenbusiness.admin_participations() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object(
    'achats', (select coalesce(jsonb_agg(to_jsonb(a) || jsonb_build_object('prenom', m.prenom, 'nom', m.nom,
        'alerteTarif', a.tarif = 'adherente' and not coalesce(womenbusiness._actif(m), false)) order by a.date desc, a.id desc), '[]')
      from (select * from womenbusiness.achats order by date desc, id desc limit 500) a left join womenbusiness.membres m on m.user_id = a.utilisateur),
    'dons', (select coalesce(jsonb_agg(to_jsonb(d) || jsonb_build_object('prenom', m.prenom, 'nom', m.nom) order by d.date desc, d.id desc), '[]')
      from (select * from womenbusiness.dons order by date desc, id desc limit 500) d left join womenbusiness.membres m on m.user_id = d.utilisateur),
    'avis', (select coalesce(jsonb_agg(jsonb_build_object('id', v.id, 'evenement', v.evenement, 'note', v.note, 'commentaire', v.commentaire, 'statut', v.statut,
        'cree_le', v.cree_le, 'prenom', m.prenom, 'nom', m.nom, 'email', m.email) order by v.cree_le desc), '[]')
      from womenbusiness.avis v join womenbusiness.membres m on m.user_id = v.utilisateur));
end $$;

create or replace function womenbusiness.admin_ajouter_achat(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare em text := lower(womenbusiness._txt(d, 'email', 200)); ty text; ev womenbusiness.evenements; dt text; mt numeric; uid uuid;
begin
  perform womenbusiness._exiger(array['admin']);
  if not womenbusiness._email_ok(em) then perform womenbusiness._erreur('Adresse e-mail invalide.'); end if;
  ty := case when d ->> 'type' in ('billet','adhesion','autre','don') then d ->> 'type' else 'billet' end;
  dt := case when womenbusiness._date_ok(d ->> 'date') then d ->> 'date' else womenbusiness._jour(womenbusiness._aujourdhui()) end;
  mt := greatest(0, coalesce(nullif(d ->> 'montant', '')::numeric, 0));
  select m.user_id into uid from womenbusiness.membres m join auth.users u on u.id = m.user_id where lower(m.email) = em and u.email_confirmed_at is not null;
  if ty = 'don' then
    if mt = 0 then perform womenbusiness._erreur('Indiquez le montant du don.'); end if;
    insert into womenbusiness.dons (utilisateur, email, montant, date, source, reference) values (uid, em, mt, dt, 'manuel', 'man-' || replace(gen_random_uuid()::text, '-', ''));
    return jsonb_build_object('ok', true, 'rattache', uid is not null);
  end if;
  if ty = 'billet' then
    ev := womenbusiness._ev(d ->> 'evenement');
    if ev.id is null then perform womenbusiness._erreur('Choisissez l''événement.'); end if;
  end if;
  insert into womenbusiness.achats (utilisateur, email, evenement, type, libelle, montant, date, source, reference, presence, tarif)
  values (uid, em, coalesce(ev.id, ''), ty,
    coalesce(nullif(womenbusiness._txt(d, 'libelle', 200), ''), case when ev.id is not null then ev.titre when ty = 'adhesion' then 'Cotisation' else 'Achat' end),
    mt, dt, 'manuel', 'man-' || replace(gen_random_uuid()::text, '-', ''),
    case when d ->> 'presence' in ('inscrite','presente','absente') then d ->> 'presence' else 'inscrite' end,
    case when ty = 'billet' and d ->> 'tarif' in ('adherente','normal') then d ->> 'tarif' else '' end);
  if uid is not null then perform womenbusiness._rattacher(uid); end if;
  return jsonb_build_object('ok', true, 'rattache', uid is not null);
end $$;

create or replace function womenbusiness.admin_presence(aid bigint, presence text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  if admin_presence.presence not in ('inscrite','presente','absente') then perform womenbusiness._erreur('Présence inconnue.'); end if;
  update womenbusiness.achats a set presence = admin_presence.presence where a.id = aid;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_supprimer_achat(aid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.achats where id = aid;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_avis(vid bigint, statut text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  if admin_avis.statut not in ('publie','masque') then perform womenbusiness._erreur('Statut inconnu.'); end if;
  update womenbusiness.avis v set statut = admin_avis.statut where v.id = vid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Événements organisés par les partenaires (publiés après validation) ----------
create or replace function womenbusiness._champs_evp(d jsonb) returns womenbusiness.evenements_partenaires language plpgsql as $$
declare e womenbusiness.evenements_partenaires;
begin
  e.titre := womenbusiness._txt(d, 'titre', 120); e.description := womenbusiness._txt(d, 'description', 1500);
  e.debut := womenbusiness._txt(d, 'debut', 16); e.fin := womenbusiness._txt(d, 'fin', 16);
  e.lieu := womenbusiness._txt(d, 'lieu', 200); e.tarif := womenbusiness._txt(d, 'tarif', 120); e.lien := womenbusiness._lien(d ->> 'lien');
  if e.titre = '' then perform womenbusiness._erreur('Donnez un titre à l''événement.'); end if;
  if e.debut !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then perform womenbusiness._erreur('Indiquez la date et l''heure de début.'); end if;
  if e.fin <> '' and (e.fin !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or e.fin < e.debut) then perform womenbusiness._erreur('La fin doit être après le début.'); end if;
  return e;
end $$;

create or replace function womenbusiness.evenements_partenaires() returns jsonb language sql stable security definer set search_path = womenbusiness, public as $$
  select jsonb_build_object('evenements', coalesce(jsonb_agg(jsonb_build_object('id', e.id, 'titre', e.titre, 'description', e.description, 'debut', e.debut, 'fin', e.fin,
      'lieu', e.lieu, 'tarif', e.tarif, 'lien', e.lien, 'partenaire', p.nom, 'logo', p.logo, 'site', p.site) order by e.debut), '[]'))
  from womenbusiness.evenements_partenaires e join womenbusiness.partenaires p on p.id = e.partenaire_id
  where e.statut = 'publie' and p.statut = 'publie'
    and coalesce(nullif(e.fin, ''), e.debut) >= to_char((now() at time zone 'America/Guadeloupe') - interval '4 hours', 'YYYY-MM-DD"T"HH24:MI') $$;

create or replace function womenbusiness.mes_evenements() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['partenaire']);
  return jsonb_build_object('evenements', (select coalesce(jsonb_agg(to_jsonb(e) order by e.debut desc), '[]') from womenbusiness.evenements_partenaires e where e.partenaire_id = womenbusiness._mon_partenaire(m)));
end $$;

create or replace function womenbusiness.creer_evenement(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; e womenbusiness.evenements_partenaires; pid bigint;
begin
  m := womenbusiness._exiger(array['partenaire']);
  pid := womenbusiness._mon_partenaire(m);
  if pid is null then perform womenbusiness._erreur('Fiche partenaire introuvable.'); end if;
  e := womenbusiness._champs_evp(d);
  insert into womenbusiness.evenements_partenaires (partenaire_id, titre, description, debut, fin, lieu, tarif, lien) values (pid, e.titre, e.description, e.debut, e.fin, e.lieu, e.tarif, e.lien);
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.maj_evenement(eid bigint, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; e womenbusiness.evenements_partenaires;
begin
  m := womenbusiness._exiger(array['partenaire']);
  e := womenbusiness._champs_evp(d);
  -- toute modification repasse par la validation du bureau
  update womenbusiness.evenements_partenaires set titre = e.titre, description = e.description, debut = e.debut, fin = e.fin, lieu = e.lieu, tarif = e.tarif, lien = e.lien, statut = 'en_attente'
  where id = eid and partenaire_id = womenbusiness._mon_partenaire(m);
  if not found then perform womenbusiness._erreur('Événement introuvable.'); end if;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.supprimer_evenement(eid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['partenaire']);
  delete from womenbusiness.evenements_partenaires where id = eid and partenaire_id = womenbusiness._mon_partenaire(m);
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_evenement_partenaire(eid bigint, statut text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  if admin_evenement_partenaire.statut not in ('en_attente','publie','refuse') then perform womenbusiness._erreur('Statut inconnu.'); end if;
  update womenbusiness.evenements_partenaires e set statut = admin_evenement_partenaire.statut where e.id = eid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- QR codes : carte d'adhérente, billets, pointage ----------
-- Ce que voit quiconque scanne une carte ou un billet : prénom, initiale du nom, validité. Rien d'autre.
create or replace function womenbusiness.verifier(type text, jeton text) returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; a record; e womenbusiness.evenements;
begin
  if coalesce(jeton, '') !~ '^[a-f0-9]{32}$' then perform womenbusiness._erreur('QR code non reconnu.'); end if;
  if verifier.type = 'carte' then
    select * into m from womenbusiness.membres where carte_jeton = jeton and role = 'adherente';
    if m.user_id is null then return '{"type":"carte","trouve":false}'::jsonb; end if;
    return jsonb_build_object('type', 'carte', 'trouve', true, 'nom', womenbusiness._nom_court(m.prenom, m.nom), 'valide', womenbusiness._actif(m), 'fin', womenbusiness._jour(m.adhesion_fin));
  end if;
  select x.*, mb.prenom, mb.nom into a from womenbusiness.achats x left join womenbusiness.membres mb on mb.user_id = x.utilisateur where x.jeton = verifier.jeton and x.type = 'billet';
  if a.id is null then return '{"type":"billet","trouve":false}'::jsonb; end if;
  e := womenbusiness._ev(a.evenement);
  return jsonb_build_object('type', 'billet', 'trouve', true, 'nom', case when a.prenom is not null then womenbusiness._nom_court(a.prenom, a.nom) else '' end,
    'evenement', a.evenement, 'titre', coalesce(e.titre, a.libelle), 'debut', e.debut, 'passe', coalesce(womenbusiness._passe(e), false), 'presence', a.presence);
end $$;

create or replace function womenbusiness.nouvelle_carte() returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['adherente']);
  update womenbusiness.membres set carte_jeton = replace(gen_random_uuid()::text, '-', '') where user_id = m.user_id returning * into m;
  return jsonb_build_object('carteJeton', m.carte_jeton);
end $$;

-- Pointage à l'entrée (bureau) ; alerte si le tarif adhérente a été payé sans adhésion active
create or replace function womenbusiness.pointage(jeton text, evenement text default null) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare a record; e womenbusiness.evenements; m womenbusiness.membres; deja boolean;
begin
  perform womenbusiness._exiger(array['admin']);
  select x.* into a from womenbusiness.achats x where x.jeton = lower(coalesce(pointage.jeton, '')) and x.type = 'billet';
  if a.id is null then perform womenbusiness._erreur('Billet introuvable.'); end if;
  select * into m from womenbusiness.membres where user_id = a.utilisateur;
  if coalesce(pointage.evenement, '') <> '' and a.evenement <> pointage.evenement then
    e := womenbusiness._ev(a.evenement);
    return jsonb_build_object('ok', false, 'mauvaisEvenement', true, 'nom', coalesce(nullif(btrim(m.prenom || ' ' || m.nom), ''), a.email), 'titre', coalesce(e.titre, a.libelle));
  end if;
  deja := a.presence = 'presente';
  if not deja then update womenbusiness.achats set presence = 'presente' where id = a.id; end if;
  return jsonb_build_object('ok', true, 'deja', deja, 'alerteTarif', a.tarif = 'adherente' and not coalesce(womenbusiness._actif(m), false), 'tarif', a.tarif,
    'nom', coalesce(nullif(btrim(m.prenom || ' ' || m.nom), ''), a.email), 'email', a.email, 'evenement', a.evenement);
end $$;

-- ---------- Notification HelloAsso (appelée uniquement par la fonction serveur « womenbusiness-helloasso ») ----------
create or replace function womenbusiness.helloasso(payload jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare d jsonb := payload -> 'data'; em text; slug text; ty text; ev_pub womenbusiness.evenements; lien_adh womenbusiness.billetterie;
  evid text := ''; ev womenbusiness.evenements; uid uuid; dt text; it jsonb; mt numeric; ref text; tf text;
begin
  if payload ->> 'eventType' <> 'Order' or d is null then return '{"ok":true,"ignore":true}'::jsonb; end if;
  em := lower(left(coalesce(d #>> '{payer,email}', ''), 200)); slug := left(coalesce(d ->> 'formSlug', ''), 200);
  if not womenbusiness._email_ok(em) then return '{"ok":true,"ignore":true}'::jsonb; end if;
  ty := case d ->> 'formType' when 'Membership' then 'adhesion' when 'Event' then 'billet' else 'autre' end;
  if slug <> '' then
    select * into ev_pub from womenbusiness.evenements where billetterie <> '' and position('/' || slug in billetterie) > 0 limit 1;
    select * into lien_adh from womenbusiness.billetterie where lien <> '' and position('/' || slug in lien) > 0 limit 1;
    evid := coalesce(ev_pub.id, lien_adh.evenement, '');
  end if;
  ev := womenbusiness._ev(evid);
  select m.user_id into uid from womenbusiness.membres m join auth.users u on u.id = m.user_id where lower(m.email) = em and u.email_confirmed_at is not null;
  dt := coalesce(nullif(left(d ->> 'date', 10), ''), womenbusiness._jour(womenbusiness._aujourdhui()));
  for it in select * from jsonb_array_elements(case when jsonb_typeof(d -> 'items') = 'array' and jsonb_array_length(d -> 'items') > 0 then d -> 'items'
      else jsonb_build_array(jsonb_build_object('id', d ->> 'id', 'name', coalesce(d ->> 'formName', slug), 'amount', d #>> '{amount,total}', 'type', case when d ->> 'formType' = 'Donation' then 'Donation' else '' end)) end) loop
    mt := round(coalesce(nullif(it ->> 'amount', '')::numeric, 0) / 100, 2);
    ref := 'ha-' || left(coalesce(it ->> 'id', d ->> 'id', ''), 60);
    if d ->> 'formType' = 'Donation' or it ->> 'type' = 'Donation' then
      insert into womenbusiness.dons (utilisateur, email, montant, date, source, reference) values (uid, em, mt, dt, 'helloasso', ref) on conflict (reference) do nothing;
      continue;
    end if;
    tf := '';
    if ty = 'billet' then
      if lien_adh.evenement is not null and ev_pub.id is null then tf := 'adherente';
      elsif ev_pub.id is not null and lien_adh.evenement is null then tf := 'normal';
      elsif ev.id is not null and not ev.gratuit and ev.tarif_adherente is not null then tf := case when mt > 0 and mt <= ev.tarif_adherente then 'adherente' else 'normal' end;
      end if;
    end if;
    insert into womenbusiness.achats (utilisateur, email, evenement, type, libelle, montant, date, source, reference, tarif)
    values (uid, em, case when ty = 'adhesion' then '' else evid end, ty, left(coalesce(it ->> 'name', d ->> 'formName', slug), 200), mt, dt, 'helloasso', ref, tf)
    on conflict (reference) do nothing;
  end loop;
  if uid is not null then perform womenbusiness._rattacher(uid); end if;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Formulaires du site ----------
-- Envoi par n'importe quelle visiteuse (connectée ou non) ; le bureau les lit dans Mon espace › Messages reçus
create or replace function womenbusiness.envoyer_demande(type text, donnees jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare em text := lower(left(btrim(coalesce(donnees ->> 'email', '')), 200)); d jsonb := '{}'; k text;
begin
  if envoyer_demande.type not in ('adhesion','inscription','contact','partenariat','candidature','newsletter') then perform womenbusiness._erreur('Formulaire inconnu.'); end if;
  if jsonb_typeof(donnees) <> 'object' or length(donnees::text) > 8000 then perform womenbusiness._erreur('Message trop long.'); end if;
  if not womenbusiness._email_ok(em) then perform womenbusiness._erreur('Indiquez une adresse e-mail valide.'); end if;
  -- anti-abus : 15 envois par adresse et par heure
  if (select count(*) from womenbusiness.demandes where email = em and cree_le > now() - interval '1 hour') >= 15 then
    perform womenbusiness._erreur('Trop d''envois d''un coup. Réessayez plus tard ou écrivez-nous directement.');
  end if;
  for k in select jsonb_object_keys(donnees) loop
    continue when k in ('rgpd', '_subject') or k !~ '^[a-z_]{1,40}$';
    d := d || jsonb_build_object(k, left(donnees ->> k, 2000));
  end loop;
  insert into womenbusiness.demandes (type, donnees, email, utilisateur)
  values (envoyer_demande.type, d, em, (select user_id from womenbusiness.membres where user_id = auth.uid()));
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_demandes() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object('demandes', (select coalesce(jsonb_agg(to_jsonb(x) order by x.cree_le desc), '[]')
    from (select * from womenbusiness.demandes order by cree_le desc limit 1000) x));
end $$;

create or replace function womenbusiness.admin_demande(did bigint, traite boolean) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  update womenbusiness.demandes d set traite = coalesce(admin_demande.traite, false) where d.id = did;
  return '{"ok":true}'::jsonb;
end $$;

create or replace function womenbusiness.admin_supprimer_demande(did bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.demandes where id = did;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Outil de gestion (gestion.html) ----------
-- Deux niveaux pour le bureau :
--  · administratrice (role = 'admin') : publications, adhérentes, partenaires, documents, courriers ;
--  · super administratrice (role = 'admin' et super_admin) : en plus, la structure du site
--    (comptes du bureau, en-tête et signature des courriers, conseil d'administration, commissions).
create or replace function womenbusiness._super() returns womenbusiness.membres
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['admin']);
  if not m.super_admin then perform womenbusiness._erreur('Réservé à la super administratrice.'); end if;
  return m;
end $$;

-- Une administratrice gère les adhérentes et les partenaires ; seule la super administratrice gère les comptes du bureau.
create or replace function womenbusiness._peut_gerer(moi womenbusiness.membres, cible womenbusiness.membres, nouveau text default null) returns void
language plpgsql as $$
begin
  if moi.super_admin then return; end if;
  if cible.role = 'admin' or nouveau = 'admin' then
    perform womenbusiness._erreur('Seule la super administratrice peut gérer les comptes du bureau.');
  end if;
end $$;

-- Changer le profil d'une personne : d = { role: adherente | partenaire | admin, superAdmin: true/false }
create or replace function womenbusiness.admin_role(uid uuid, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; c womenbusiness.membres; r text; sup boolean;
begin
  m := womenbusiness._exiger(array['admin']);
  r := d ->> 'role';
  if coalesce(r, '') not in ('adherente','partenaire','admin') then perform womenbusiness._erreur('Profil inconnu.'); end if;
  select * into c from womenbusiness.membres where user_id = uid;
  if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
  perform womenbusiness._peut_gerer(m, c, r);
  sup := r = 'admin' and coalesce((d ->> 'superAdmin')::boolean, false);
  if c.user_id = m.user_id and (r <> 'admin' or (m.super_admin and not sup)) then
    perform womenbusiness._erreur('Vous ne pouvez pas retirer vos propres droits : demandez à une autre super administratrice.');
  end if;
  update womenbusiness.membres set role = r, super_admin = sup where user_id = uid;
  if r = 'partenaire' then
    insert into womenbusiness.partenaires (user_id, nom, telephone) values (uid, c.entreprise, c.telephone) on conflict (user_id) do nothing;
  elsif c.role = 'partenaire' then
    update womenbusiness.partenaires set statut = 'masque' where user_id = uid; -- la fiche n'est plus affichée
  end if;
  return '{"ok":true}'::jsonb;
end $$;

-- Modifier la fiche d'une personne depuis l'outil de gestion
create or replace function womenbusiness.admin_maj_membre(uid uuid, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; c womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['admin']);
  select * into c from womenbusiness.membres where user_id = uid;
  if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
  perform womenbusiness._peut_gerer(m, c);
  if womenbusiness._txt(d, 'prenom', 80) = '' then perform womenbusiness._erreur('Indiquez le prénom.'); end if;
  update womenbusiness.membres set prenom = womenbusiness._txt(d, 'prenom', 80), nom = womenbusiness._txt(d, 'nom', 80),
    telephone = womenbusiness._txt(d, 'telephone', 30), entreprise = womenbusiness._txt(d, 'entreprise', 120),
    ville = womenbusiness._txt(d, 'ville', 80), activite = womenbusiness._txt(d, 'activite', 120),
    formule = womenbusiness._txt(d, 'formule', 60), presentation = womenbusiness._txt(d, 'presentation', 1500),
    site = womenbusiness._lien(d ->> 'site'), instagram = womenbusiness._lien(d ->> 'instagram')
  where user_id = uid;
  return '{"ok":true}'::jsonb;
end $$;

-- L'identifiant de connexion sert-il encore à un autre site du projet ? (une table d'un autre espace qui le référence)
create or replace function womenbusiness._identifiant_libre(uid uuid) returns boolean
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare r record; pris boolean;
begin
  for r in select c.conrelid::regclass as t, a.attname as col
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_class k on k.oid = c.conrelid join pg_namespace n on n.oid = k.relnamespace
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and n.nspname not in ('auth', 'storage', 'womenbusiness') loop
    execute format('select exists (select 1 from %s where %I = $1)', r.t, r.col) into pris using uid;
    if pris then return false; end if;
  end loop;
  return true;
end $$;

-- Retirer l'accès au site (l'identifiant de connexion reste : il peut servir à un autre site du projet)
create or replace function womenbusiness.admin_retirer(uid uuid) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; c womenbusiness.membres;
begin
  m := womenbusiness._exiger(array['admin']);
  select * into c from womenbusiness.membres where user_id = uid;
  if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
  if c.user_id = m.user_id then perform womenbusiness._erreur('Vous ne pouvez pas retirer votre propre accès.'); end if;
  perform womenbusiness._peut_gerer(m, c);
  delete from womenbusiness.membres where user_id = uid;
  return '{"ok":true}'::jsonb;
end $$;

-- Appelée UNIQUEMENT par la fonction Edge « womenbusiness-comptes » (clé de service) :
-- vérifie les droits de la personne connectée, puis enregistre le compte créé.
create or replace function womenbusiness.gestion_compte(appelant uuid, action text, d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; c womenbusiness.membres; r text; em text; uid uuid; ent text; tel text;
begin
  select * into m from womenbusiness.membres where user_id = appelant;
  if m.user_id is null or m.role <> 'admin' then perform womenbusiness._erreur('Réservé au bureau.'); end if;
  perform set_config('womenbusiness.acteur', appelant::text, true);  -- pour l'historique
  if action = 'mdp' then
    select * into c from womenbusiness.membres where user_id = nullif(d ->> 'uid', '')::uuid;
    if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
    perform womenbusiness._peut_gerer(m, c);
    perform womenbusiness._journal('action', 'Nouveau mot de passe donné', womenbusiness._nom_membre(to_jsonb(c)));
    return '{"ok":true}'::jsonb;
  end if;
  if action = 'supprimer' then
    select * into c from womenbusiness.membres where user_id = nullif(d ->> 'uid', '')::uuid;
    if c.user_id is null then perform womenbusiness._erreur('Compte introuvable.'); end if;
    if c.user_id = m.user_id then perform womenbusiness._erreur('Vous ne pouvez pas supprimer votre propre compte d''ici.'); end if;
    perform womenbusiness._peut_gerer(m, c);
    delete from womenbusiness.membres where user_id = c.user_id;
    -- l'identifiant de connexion n'est supprimé que s'il ne sert à aucun autre site du projet
    return jsonb_build_object('ok', true, 'identifiantLibre', womenbusiness._identifiant_libre(c.user_id));
  end if;
  if action not in ('preparer','creer') then perform womenbusiness._erreur('Action inconnue.'); end if;
  r := d ->> 'role'; em := lower(btrim(coalesce(d ->> 'email', '')));
  if coalesce(r, '') not in ('adherente','partenaire','admin') then perform womenbusiness._erreur('Profil inconnu.'); end if;
  if r = 'admin' and not m.super_admin then perform womenbusiness._erreur('Seule la super administratrice peut créer un compte du bureau.'); end if;
  if not womenbusiness._email_ok(em) then perform womenbusiness._erreur('Adresse e-mail invalide.'); end if;
  if womenbusiness._txt(d, 'prenom', 80) = '' then perform womenbusiness._erreur('Indiquez le prénom.'); end if;
  if action = 'preparer' then
    select id into uid from auth.users where lower(email) = em limit 1;
    if uid is not null and exists (select 1 from womenbusiness.membres where user_id = uid) then
      perform womenbusiness._erreur('Cette personne a déjà un compte Women Business : changez son profil dans la liste.');
    end if;
    return jsonb_build_object('existant', uid);
  end if;
  uid := nullif(d ->> 'uid', '')::uuid;
  if uid is null or not exists (select 1 from auth.users where id = uid and lower(email) = em) then perform womenbusiness._erreur('Identifiant introuvable.'); end if;
  ent := womenbusiness._txt(d, 'entreprise', 120); tel := womenbusiness._txt(d, 'telephone', 30);
  insert into womenbusiness.membres (user_id, email, role, super_admin, prenom, nom, telephone, entreprise)
  values (uid, em, r, r = 'admin' and m.super_admin and coalesce((d ->> 'superAdmin')::boolean, false),
          womenbusiness._txt(d, 'prenom', 80), womenbusiness._txt(d, 'nom', 80), tel, ent);
  if r = 'partenaire' then
    insert into womenbusiness.partenaires (user_id, nom, telephone) values (uid, ent, tel) on conflict (user_id) do nothing;
  end if;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Agenda ----------
-- Le site part de js/events.js et applique par-dessus les événements créés ou modifiés dans l'outil.
create or replace function womenbusiness.agenda() returns jsonb language sql stable security definer set search_path = womenbusiness, public as $$
  select jsonb_build_object('agenda', coalesce(jsonb_agg(jsonb_build_object('id', id, 'publie', publie, 'donnees', donnees, 'majLe', maj_le) order by debut), '[]'))
  from womenbusiness.evenements where donnees is not null $$;

create or replace function womenbusiness.admin_evenement(d jsonb, publie boolean default true) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
#variable_conflict use_variable
declare eid text; deb text; fn text; t jsonb; gratuit boolean; dn jsonb;
begin
  perform womenbusiness._exiger(array['admin']);
  if jsonb_typeof(d) <> 'object' then perform womenbusiness._erreur('Format invalide.'); end if;
  eid := coalesce(d ->> 'id', '');
  if eid !~ '^[a-z0-9-]{2,60}$' then perform womenbusiness._erreur('Identifiant invalide (lettres minuscules, chiffres et tirets).'); end if;
  if btrim(coalesce(d ->> 'titre', '')) = '' then perform womenbusiness._erreur('Donnez un titre à l''événement.'); end if;
  deb := coalesce(d ->> 'debut', ''); fn := coalesce(nullif(d ->> 'fin', ''), deb);
  if deb !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' then perform womenbusiness._erreur('Indiquez la date et l''heure de début.'); end if;
  if fn !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$' or fn < deb then perform womenbusiness._erreur('La fin doit être après le début.'); end if;
  if length(d::text) > 100000 then perform womenbusiness._erreur('Fiche trop longue.'); end if;
  perform womenbusiness._lien(d ->> 'billetterie');
  t := coalesce(d -> 'tarifs', '{}');
  gratuit := coalesce((t ->> 'gratuit')::boolean, false) or coalesce((t ->> 'surInvitation')::boolean, false);
  dn := d - 'start' - 'end';
  insert into womenbusiness.evenements as e (id, titre, debut, fin, billetterie, tarif_adherente, gratuit, donnees, publie, maj_le)
  values (eid, left(d ->> 'titre', 200), deb, fn, womenbusiness._lien(d ->> 'billetterie'),
    case when gratuit then null else nullif(t ->> 'adherente', '')::numeric end, gratuit, dn, coalesce(publie, true), now())
  on conflict (id) do update set titre = excluded.titre, debut = excluded.debut, fin = excluded.fin, billetterie = excluded.billetterie,
    tarif_adherente = excluded.tarif_adherente, gratuit = excluded.gratuit, donnees = excluded.donnees, publie = excluded.publie, maj_le = now();
  return jsonb_build_object('ok', true, 'id', eid);
end $$;

-- ---------- Publications ----------
create or replace function womenbusiness._pub(p womenbusiness.publications, complet boolean default true) returns jsonb language sql stable as $$
  select jsonb_build_object('id', 'p' || p.id, 'num', p.id, 'titre', p.titre, 'categorie', p.categorie, 'resume', p.resume,
    'contenu', case when complet then p.contenu else '' end, 'image', p.image,
    'date', to_char(coalesce(p.debut, p.cree_le) at time zone 'America/Guadeloupe', 'YYYY-MM-DD'),
    'publicSite', p.public_site, 'adherentes', p.adherentes, 'partenaires', p.partenaires,
    'aLaUne', p.a_la_une, 'publie', p.publie, 'debut', p.debut, 'fin', p.fin, 'creeLe', p.cree_le, 'majLe', p.maj_le) $$;
create or replace function womenbusiness._pub_en_ligne(p womenbusiness.publications) returns boolean language sql stable as
$$ select p.publie and (p.debut is null or p.debut <= now()) and (p.fin is null or p.fin > now()) $$;
-- La personne connectée (ou la visiteuse, m vide) peut-elle lire cette publication ?
create or replace function womenbusiness._pub_pour(p womenbusiness.publications, m womenbusiness.membres) returns boolean language sql stable as $$
  select p.public_site or (m.user_id is not null and (m.role = 'admin'
    or (p.partenaires and m.role = 'partenaire')
    or (p.adherentes and m.role = 'adherente' and womenbusiness._actif(m)))) $$;

-- Pour les pages publiques (actualités, accueil)
create or replace function womenbusiness.publications_publiques() returns jsonb language sql stable security definer set search_path = womenbusiness, public as $$
  select jsonb_build_object('publications', coalesce(jsonb_agg(womenbusiness._pub(p, false) order by coalesce(p.debut, p.cree_le) desc), '[]'))
  from (select * from womenbusiness.publications p where p.public_site and womenbusiness._pub_en_ligne(p) order by coalesce(p.debut, p.cree_le) desc limit 30) p $$;

create or replace function womenbusiness.publication(pid bigint) returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare p womenbusiness.publications; m womenbusiness.membres;
begin
  select * into p from womenbusiness.publications where id = pid;
  m := womenbusiness._moi();
  if p.id is null or not (womenbusiness._pub_en_ligne(p) or coalesce(m.role, '') = 'admin') or not womenbusiness._pub_pour(p, m) then
    perform womenbusiness._erreur('Publication introuvable ou réservée aux membres.');
  end if;
  return jsonb_build_object('publication', womenbusiness._pub(p));
end $$;

-- Pour Mon espace : les publications adressées à mon profil
create or replace function womenbusiness.mes_publications() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres;
begin
  m := womenbusiness._exiger();
  return jsonb_build_object('publications', (select coalesce(jsonb_agg(womenbusiness._pub(p) order by coalesce(p.debut, p.cree_le) desc), '[]')
    from womenbusiness.publications p where womenbusiness._pub_en_ligne(p) and (
      (p.adherentes and m.role = 'adherente' and womenbusiness._actif(m)) or (p.partenaires and m.role = 'partenaire')
      or (m.role = 'admin' and (p.adherentes or p.partenaires)))));
end $$;

create or replace function womenbusiness.admin_publications() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object('publications', (select coalesce(jsonb_agg(womenbusiness._pub(p) order by p.cree_le desc), '[]') from womenbusiness.publications p));
end $$;

create or replace function womenbusiness.enregistrer_publication(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; r womenbusiness.publications; pid bigint; img text; deb timestamptz; fn timestamptz;
begin
  m := womenbusiness._exiger(array['admin']);
  pid := nullif(d ->> 'num', '')::bigint;
  img := coalesce(d ->> 'image', '');
  if img <> '' and not (img ~ '^data:image/(jpeg|png|webp);base64,' or img ~ '^https://' or img ~ '^img/[a-z0-9._-]+$') then perform womenbusiness._erreur('Image non reconnue.'); end if;
  if length(img) > 900000 then perform womenbusiness._erreur('Photo trop lourde : choisissez une image plus petite.'); end if;
  if coalesce(d ->> 'debut', '') <> '' then
    if (d ->> 'debut') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}' then perform womenbusiness._erreur('Date de début invalide.'); end if;
    deb := (d ->> 'debut')::timestamptz;
  end if;
  if coalesce(d ->> 'fin', '') <> '' then
    if (d ->> 'fin') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}' then perform womenbusiness._erreur('Date de fin invalide.'); end if;
    fn := (d ->> 'fin')::timestamptz;
  end if;
  if deb is not null and fn is not null and fn <= deb then perform womenbusiness._erreur('La fin doit être après le début.'); end if;
  if womenbusiness._txt(d, 'titre', 160) = '' then perform womenbusiness._erreur('Donnez un titre à la publication.'); end if;
  if not (coalesce((d ->> 'publicSite')::boolean, false) or coalesce((d ->> 'adherentes')::boolean, false) or coalesce((d ->> 'partenaires')::boolean, false)) then
    perform womenbusiness._erreur('Cochez au moins un public : tout le site, les adhérentes ou les partenaires.');
  end if;
  if pid is null then
    insert into womenbusiness.publications (titre, auteur) values ('-', m.user_id) returning id into pid;
  elsif not exists (select 1 from womenbusiness.publications where id = pid) then
    perform womenbusiness._erreur('Publication introuvable.');
  end if;
  update womenbusiness.publications set
    titre = womenbusiness._txt(d, 'titre', 160), categorie = coalesce(nullif(womenbusiness._txt(d, 'categorie', 40), ''), 'Actualité'),
    resume = womenbusiness._txt(d, 'resume', 400), contenu = left(coalesce(d ->> 'contenu', ''), 20000), image = img,
    public_site = coalesce((d ->> 'publicSite')::boolean, false), adherentes = coalesce((d ->> 'adherentes')::boolean, false),
    partenaires = coalesce((d ->> 'partenaires')::boolean, false), a_la_une = coalesce((d ->> 'aLaUne')::boolean, false),
    publie = coalesce((d ->> 'publie')::boolean, true), debut = deb, fin = fn, maj_le = now()
  where id = pid returning * into r;
  return jsonb_build_object('publication', womenbusiness._pub(r));
end $$;

create or replace function womenbusiness.supprimer_publication(pid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.publications where id = pid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Structure : en-tête, signature, conseil d'administration, commissions ----------
create or replace function womenbusiness.parametres_publics() returns jsonb language sql stable security definer set search_path = womenbusiness, public as $$
  select jsonb_build_object(
    'association', coalesce((select valeur - 'signature' from womenbusiness.parametres where cle = 'association'), '{}'),
    'conseil', (select valeur from womenbusiness.parametres where cle = 'conseil'),
    'commissions', (select valeur from womenbusiness.parametres where cle = 'commissions')) $$;

create or replace function womenbusiness.admin_parametres() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object(
    'association', coalesce((select valeur from womenbusiness.parametres where cle = 'association'), '{}'),
    'conseil', (select valeur from womenbusiness.parametres where cle = 'conseil'),
    'commissions', (select valeur from womenbusiness.parametres where cle = 'commissions'));
end $$;

create or replace function womenbusiness.maj_parametre(cle text, valeur jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
#variable_conflict use_column
declare k text := maj_parametre.cle; v jsonb := maj_parametre.valeur;
begin
  perform womenbusiness._super();
  if k not in ('association','conseil','commissions') then perform womenbusiness._erreur('Réglage inconnu.'); end if;
  if k = 'association' and jsonb_typeof(v) <> 'object' then perform womenbusiness._erreur('Format invalide.'); end if;
  if k <> 'association' and jsonb_typeof(v) <> 'array' then perform womenbusiness._erreur('Format invalide.'); end if;
  if length(v::text) > 4000000 then perform womenbusiness._erreur('Trop lourd : réduisez la taille des photos.'); end if;
  insert into womenbusiness.parametres (cle, valeur, maj_le) values (k, v, now())
  on conflict (cle) do update set valeur = excluded.valeur, maj_le = now();
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Courriers et documents types ----------
create or replace function womenbusiness.courriers() returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object('courriers', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'modele', c.modele, 'titre', c.titre, 'donnees', c.donnees,
      'creeLe', c.cree_le, 'majLe', c.maj_le, 'auteur', btrim(coalesce(m.prenom, '') || ' ' || coalesce(m.nom, ''))) order by c.maj_le desc), '[]')
    from womenbusiness.courriers c left join womenbusiness.membres m on m.user_id = c.auteur));
end $$;

create or replace function womenbusiness.enregistrer_courrier(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; cid bigint;
begin
  m := womenbusiness._exiger(array['admin']);
  cid := nullif(d ->> 'id', '')::bigint;
  if jsonb_typeof(coalesce(d -> 'donnees', '{}')) <> 'object' or length(coalesce(d -> 'donnees', '{}')::text) > 200000 then perform womenbusiness._erreur('Courrier trop long.'); end if;
  if cid is null then
    insert into womenbusiness.courriers (modele, auteur) values ('libre', m.user_id) returning id into cid;
  elsif not exists (select 1 from womenbusiness.courriers where id = cid) then
    perform womenbusiness._erreur('Courrier introuvable.');
  end if;
  update womenbusiness.courriers set modele = coalesce(nullif(womenbusiness._txt(d, 'modele', 40), ''), 'libre'),
    titre = womenbusiness._txt(d, 'titre', 200), donnees = coalesce(d -> 'donnees', '{}'), maj_le = now() where id = cid;
  return jsonb_build_object('ok', true, 'id', cid);
end $$;

create or replace function womenbusiness.supprimer_courrier(cid bigint) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.courriers where id = cid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Historique des connexions et des actions ----------
-- Qui s'est connecté, quand, et qui a fait quoi (comptes, adhésions, publications, documents…).
-- Consultable par la super administratrice dans l'outil de gestion (rubrique Historique).
-- Les lignes de plus de 13 mois sont effacées automatiquement.
create table if not exists womenbusiness.journal (
  id bigserial primary key,
  quand timestamptz not null default now(),
  acteur uuid,                                   -- pas de lien : l'historique reste si le compte est supprimé
  acteur_nom text not null default '', acteur_role text not null default '',
  type text not null default 'action' check (type in ('connexion','action')),
  action text not null default '', cible text not null default '', detail text not null default ''
);
create index if not exists journal_quand on womenbusiness.journal (quand desc);
create index if not exists journal_acteur on womenbusiness.journal (acteur, quand desc);
alter table womenbusiness.journal enable row level security;
revoke all on womenbusiness.journal from anon, authenticated;

-- Qui agit : la personne connectée, ou celle du bureau qui passe par la fonction de gestion des comptes
create or replace function womenbusiness._acteur() returns uuid language plpgsql stable as $$
begin
  return coalesce(auth.uid(), nullif(current_setting('womenbusiness.acteur', true), '')::uuid);
exception when others then return null;
end $$;

create or replace function womenbusiness._journal(typ text, act text, cib text default '', det text default '', sans_acteur text default 'Automatique')
returns void language plpgsql security definer set search_path = womenbusiness, public as $$
declare a uuid := womenbusiness._acteur(); m womenbusiness.membres;
begin
  if a is not null then select * into m from womenbusiness.membres where user_id = a; end if;
  insert into womenbusiness.journal (acteur, acteur_nom, acteur_role, type, action, cible, detail)
  values (a,
    case when m.user_id is not null then coalesce(nullif(btrim(m.prenom || ' ' || m.nom), ''), m.email)
         when a is not null then coalesce((select email from auth.users where id = a), 'Compte inconnu')
         else sans_acteur end,
    case when m.user_id is null then '' when m.role = 'admin' and m.super_admin then 'super' else m.role end,
    typ, left(coalesce(act, ''), 200), left(coalesce(cib, ''), 300), left(coalesce(det, ''), 1000));
  -- ménage : on ne garde que 13 mois d'historique
  if random() < 0.02 then delete from womenbusiness.journal where quand < now() - interval '13 months'; end if;
end $$;

create or replace function womenbusiness._nom_membre(j jsonb) returns text language sql immutable as $$
  select coalesce(nullif(btrim(coalesce(j ->> 'prenom', '') || ' ' || coalesce(j ->> 'nom', '')), ''), j ->> 'email', '') $$;

create or replace function womenbusiness._profil_txt(role text, sup boolean) returns text language sql immutable as $$
  select case when role = 'admin' and sup then 'Super administratrice' when role = 'admin' then 'Administratrice'
    when role = 'partenaire' then 'Partenaire' else 'Adhérente' end $$;

-- Noms lisibles des champs modifiés
create or replace function womenbusiness._champs_modifies(o jsonb, n jsonb) returns text language sql immutable as $$
  select coalesce(string_agg(distinct coalesce(case k
      when 'titre' then 'titre' when 'resume' then 'résumé' when 'contenu' then 'texte' when 'image' then 'image'
      when 'publie' then 'mise en ligne' when 'public_site' then 'public' when 'adherentes' then 'public' when 'partenaires' then 'public'
      when 'a_la_une' then 'à la une' when 'debut' then 'dates' when 'fin' then 'dates' when 'statut' then 'statut'
      when 'description' then 'description' when 'lien' then 'lien' when 'nom' then 'nom' when 'prenom' then 'prénom'
      when 'telephone' then 'téléphone' when 'entreprise' then 'entreprise' when 'activite' then 'activité' when 'ville' then 'ville'
      when 'site' then 'site' when 'instagram' then 'Instagram' when 'presentation' then 'présentation' when 'formule' then 'formule'
      when 'pseudo' then 'pseudo' when 'annuaire' then 'annuaire' when 'secteurs' then 'secteurs' when 'affichage' then 'affichage'
      when 'categorie' then 'catégorie' when 'destinataires' then 'destinataires' when 'fichier_id' then 'pièce jointe'
      when 'code' then 'code' when 'avantage' then 'avantage' when 'active' then 'activée' when 'valeur' then 'contenu'
      when 'donnees' then 'contenu' when 'presence' then 'présence' when 'montant' then 'montant' when 'traite' then 'traité'
      when 'logo' then 'logo' when 'adresse' then 'adresse' when 'note' then 'note' when 'commentaire' then 'commentaire'
      when 'modele' then 'modèle' when 'tarif' then 'tarif' when 'lieu' then 'lieu' when 'evenement' then 'événement'
      else null end, replace(k, '_', ' ')), ', '), '')
  from jsonb_object_keys(n) k
  where k not in ('maj_le', 'cree_le', 'id', 'jeton', 'carte_jeton', 'annuaire_le', 'auteur', 'email')
    and (o -> k) is distinct from (n -> k) $$;

-- Déclencheur posé sur les tables : chaque création, modification ou suppression laisse une trace
create or replace function womenbusiness._journal_trace() returns trigger
language plpgsql security definer set search_path = womenbusiness, public as $$
declare o jsonb := case when TG_OP <> 'INSERT' then to_jsonb(OLD) end;
        n jsonb := case when TG_OP <> 'DELETE' then to_jsonb(NEW) end;
        r jsonb := coalesce(n, o); t text := TG_TABLE_NAME; verbe text; nom text; cib text; det text := ''; sans text := 'Automatique';
        ch text;
begin
  if TG_OP = 'UPDATE' and o = n then return null; end if;
  ch := case when TG_OP = 'UPDATE' then womenbusiness._champs_modifies(o, n) else '' end;

  if t = 'membres' then
    cib := womenbusiness._nom_membre(r);
    if TG_OP = 'INSERT' then
      perform womenbusiness._journal('action', 'Compte créé', cib, womenbusiness._profil_txt(n ->> 'role', (n ->> 'super_admin')::boolean));
    elsif TG_OP = 'DELETE' then
      perform womenbusiness._journal('action', 'Compte supprimé', cib, womenbusiness._profil_txt(o ->> 'role', (o ->> 'super_admin')::boolean));
    else
      if (o ->> 'role', o ->> 'super_admin') is distinct from (n ->> 'role', n ->> 'super_admin') then
        perform womenbusiness._journal('action', 'Profil changé', cib,
          womenbusiness._profil_txt(o ->> 'role', (o ->> 'super_admin')::boolean) || ' → ' || womenbusiness._profil_txt(n ->> 'role', (n ->> 'super_admin')::boolean));
      end if;
      if (o ->> 'adhesion') is distinct from (n ->> 'adhesion') then
        perform womenbusiness._journal('action', case n ->> 'adhesion' when 'active' then 'Adhésion validée' when 'demande' then 'Adhésion demandée' else 'Adhésion retirée' end,
          cib, case when n ->> 'adhesion' = 'active' then 'du ' || coalesce(to_char((n ->> 'adhesion_debut')::date, 'DD/MM/YYYY'), '?') || ' au ' || coalesce(to_char((n ->> 'adhesion_fin')::date, 'DD/MM/YYYY'), '?') else '' end
          || case when coalesce(n ->> 'formule', '') <> '' then ' · ' || (n ->> 'formule') else '' end, 'HelloAsso ou automatique');
      elsif (o ->> 'adhesion_debut', o ->> 'adhesion_fin') is distinct from (n ->> 'adhesion_debut', n ->> 'adhesion_fin') then
        perform womenbusiness._journal('action', 'Dates d''adhésion modifiées', cib,
          'du ' || coalesce(to_char((n ->> 'adhesion_debut')::date, 'DD/MM/YYYY'), '?') || ' au ' || coalesce(to_char((n ->> 'adhesion_fin')::date, 'DD/MM/YYYY'), '?'), 'HelloAsso ou automatique');
      end if;
      if (o ->> 'carte_jeton') is distinct from (n ->> 'carte_jeton') then
        perform womenbusiness._journal('action', 'Nouvelle carte de membre', cib);
      end if;
      ch := womenbusiness._champs_modifies(o - 'role' - 'super_admin' - 'adhesion' - 'adhesion_debut' - 'adhesion_fin', n - 'role' - 'super_admin' - 'adhesion' - 'adhesion_debut' - 'adhesion_fin');
      if ch <> '' then perform womenbusiness._journal('action', 'Fiche modifiée', cib, ch); end if;
    end if;
    return null;
  end if;

  -- copie de l'agenda du site (js/events.js) : seule une modification faite dans l'outil compte
  if t = 'evenements' and o -> 'donnees' is not distinct from n -> 'donnees' and o -> 'publie' is not distinct from n -> 'publie'
     and coalesce(r -> 'donnees', 'null'::jsonb) = 'null'::jsonb then return null; end if;

  nom := case t
    when 'publications' then 'Publication' when 'documents' then 'Document partagé' when 'courriers' then 'Courrier'
    when 'evenements' then 'Événement de l''agenda' when 'partenaires' then 'Fiche partenaire' when 'offres' then 'Offre'
    when 'evenements_partenaires' then 'Événement de partenaire' when 'secteurs' then 'Secteur d''activité'
    when 'billetterie' then 'Lien de billetterie' when 'achats' then 'Billet ou cotisation' when 'dons' then 'Don'
    when 'avis' then 'Avis' when 'demandes' then 'Formulaire du site' when 'parametres' then 'Structure du site'
    when 'annuaire_partenaires' then 'Fiche de l''annuaire'
    else t end;
  cib := coalesce(nullif(r ->> 'titre', ''), nullif(r ->> 'nom', ''), nullif(r ->> 'libelle', ''), '');
  if t = 'parametres' then cib := case r ->> 'cle' when 'association' then 'En-tête et signature des courriers' when 'conseil' then 'Conseil d''administration' when 'commissions' then 'Bureau et commissions' else r ->> 'cle' end; end if;
  if t = 'evenements' then cib := coalesce(nullif(r -> 'donnees' ->> 'titre', ''), r ->> 'titre', r ->> 'id'); end if;
  if t = 'billetterie' then cib := coalesce((select titre from womenbusiness.evenements where id = r ->> 'evenement'), r ->> 'evenement'); end if;
  if t in ('achats', 'dons') then
    cib := concat_ws(' · ', nullif(cib, ''), r ->> 'email');
    if t = 'achats' and cib = r ->> 'email' then cib := concat_ws(' · ', nullif(r ->> 'evenement', ''), r ->> 'email'); end if;
    if TG_OP <> 'UPDATE' and coalesce((r ->> 'montant')::numeric, 0) > 0 then det := (r ->> 'montant') || ' €'; end if;
    if r ->> 'source' = 'helloasso' then sans := 'HelloAsso'; end if;
  end if;
  if t = 'avis' then cib := r ->> 'evenement'; end if;
  if t = 'annuaire_partenaires' then
    if auth.uid() is null then return null; end if; -- import des fiches de départ depuis Supabase : pas de trace
    cib := concat_ws(' · ', nullif(r ->> 'nom', ''), nullif(r ->> 'contact', ''));
  end if;
  if t = 'demandes' then
    cib := case r ->> 'type' when 'adhesion' then 'Demande d''adhésion' when 'inscription' then 'Inscription à un événement' when 'contact' then 'Message de contact'
      when 'partenariat' then 'Demande de partenariat' when 'candidature' then 'Candidature aux Awards' when 'newsletter' then 'Lettre d''information' else r ->> 'type' end
      || case when coalesce(r ->> 'email', '') <> '' then ' · ' || (r ->> 'email') else '' end;
    sans := 'Visiteuse du site';
  end if;

  if TG_OP = 'INSERT' then verbe := case when t = 'demandes' then 'reçu' when t in ('achats', 'dons') then 'enregistré' else 'créé' end;
  elsif TG_OP = 'DELETE' then verbe := 'supprimé';
  else
    verbe := 'modifié'; det := ch;
    if ch = 'mise en ligne' and n ? 'publie' then verbe := case when (n ->> 'publie')::boolean then 'mis en ligne' else 'retiré du site' end; det := ''; end if;
    if ch = 'statut' then det := (o ->> 'statut') || ' → ' || (n ->> 'statut'); end if;
    if ch = 'présence' then verbe := 'pointé'; det := n ->> 'presence'; end if;
    if t = 'demandes' and ch = 'traité' then verbe := case when (n ->> 'traite')::boolean then 'marqué traité' else 'marqué à traiter' end; det := ''; end if;
  end if;
  -- accord au féminin pour les mots féminins
  if nom in ('Publication', 'Fiche partenaire', 'Offre', 'Fiche de l''annuaire') then
    verbe := regexp_replace(regexp_replace(verbe, '^(\S*é)(\s|$)', '\1e\2'), '^mis en ligne$', 'mise en ligne');
  end if;
  perform womenbusiness._journal('action', nom || ' ' || verbe, cib, det, sans);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['membres','partenaires','offres','billetterie','documents','secteurs','evenements','achats','dons','avis',
                           'evenements_partenaires','demandes','publications','courriers','parametres','annuaire_partenaires'] loop
    execute format('drop trigger if exists journal on womenbusiness.%I', t);
    execute format('create trigger journal after insert or update or delete on womenbusiness.%I for each row execute function womenbusiness._journal_trace()', t);
  end loop;
end $$;

-- Appelée par le site à chaque connexion (et à l'ouverture de l'outil ou de Mon espace, une fois par heure au plus)
create or replace function womenbusiness.journal_connexion(quoi text default 'connexion') returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; ua text; ou text;
begin
  select * into m from womenbusiness.membres where user_id = auth.uid();
  if m.user_id is null then return '{"ok":true}'::jsonb; end if;  -- identifiant d'un autre site du projet
  if quoi not in ('connexion', 'gestion', 'espace') then quoi := 'connexion'; end if;
  if quoi <> 'connexion' and exists (select 1 from womenbusiness.journal where acteur = m.user_id and type = 'connexion' and quand > now() - interval '1 hour') then
    return '{"ok":true}'::jsonb;
  end if;
  begin ua := coalesce(current_setting('request.headers', true)::json ->> 'user-agent', ''); exception when others then ua := ''; end;
  ou := case when ua ~* 'iphone|ipad' then 'iPhone ou iPad' when ua ~* 'android' then 'Android' when ua ~* 'mobile' then 'téléphone'
    when ua ~* 'windows' then 'ordinateur Windows' when ua ~* 'mac os' then 'Mac' when ua <> '' then 'ordinateur' else '' end;
  perform womenbusiness._journal('connexion',
    case quoi when 'gestion' then 'Ouverture de l''outil de gestion' when 'espace' then 'Ouverture de Mon espace' else 'Connexion' end,
    '', case when ou <> '' then 'depuis ' || ou else '' end);
  return '{"ok":true}'::jsonb;
end $$;

-- Lecture de l'historique : super administratrice uniquement
create or replace function womenbusiness.admin_journal(f jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = womenbusiness, public as $$
declare m womenbusiness.membres; typ text := coalesce(f ->> 'type', ''); qui uuid; du date; au date; q text; lim int;
begin
  m := womenbusiness._exiger(array['admin']);
  if not m.super_admin then perform womenbusiness._erreur('Réservé à la super administratrice.'); end if;
  if coalesce(f ->> 'qui', '') ~ '^[0-9a-f-]{36}$' then qui := (f ->> 'qui')::uuid; end if;
  if womenbusiness._date_ok(f ->> 'du') then du := (f ->> 'du')::date; end if;
  if womenbusiness._date_ok(f ->> 'au') then au := (f ->> 'au')::date; end if;
  q := nullif(lower(btrim(coalesce(f ->> 'recherche', ''))), '');
  lim := least(greatest(coalesce(nullif(f ->> 'limite', '')::int, 300), 1), 2000);
  return jsonb_build_object(
    'lignes', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id, 'quand', j.quand, 'acteur', j.acteur, 'qui', j.acteur_nom, 'role', j.acteur_role,
        'type', j.type, 'action', j.action, 'cible', j.cible, 'detail', j.detail) order by j.quand desc, j.id desc), '[]')
      from (select * from womenbusiness.journal j
            where (typ = '' or j.type = typ) and (qui is null or j.acteur = qui)
              and (du is null or (j.quand at time zone 'America/Guadeloupe')::date >= du)
              and (au is null or (j.quand at time zone 'America/Guadeloupe')::date <= au)
              and (q is null or lower(j.acteur_nom || ' ' || j.action || ' ' || j.cible || ' ' || j.detail) like '%' || q || '%')
            order by j.quand desc, j.id desc limit lim) j),
    'personnes', (select coalesce(jsonb_agg(jsonb_build_object('id', p.acteur, 'nom', p.nom) order by p.nom), '[]')
      from (select distinct on (acteur) acteur, acteur_nom nom from womenbusiness.journal where acteur is not null order by acteur, quand desc) p),
    'total', (select count(*) from womenbusiness.journal));
end $$;

-- ---------- Annuaire des partenaires (outil de gestion, bureau seulement) ----------
create or replace function womenbusiness._fiche_annuaire(a womenbusiness.annuaire_partenaires) returns jsonb language sql stable as $$
  select jsonb_build_object('id', a.id, 'nom', a.nom, 'categorie', a.categorie, 'contact', a.contact, 'fonction', a.fonction,
    'telephone', a.telephone, 'email', a.email, 'adresse', a.adresse, 'soutien', a.soutien, 'statut', a.statut,
    'dateContact', womenbusiness._jour(a.date_contact), 'suite', a.suite, 'observations', a.observations, 'majLe', a.maj_le) $$;

create or replace function womenbusiness.annuaire_partenaires() returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  return jsonb_build_object('fiches', (select coalesce(jsonb_agg(womenbusiness._fiche_annuaire(a) order by a.categorie, a.nom, a.id), '[]') from womenbusiness.annuaire_partenaires a));
end $$;

-- Créer ou modifier une fiche : d = { id (vide = nouvelle), nom, categorie, contact, fonction, telephone, email, adresse, soutien, statut, dateContact, suite, observations }
create or replace function womenbusiness.enregistrer_fiche_annuaire(d jsonb) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
declare aid text; a womenbusiness.annuaire_partenaires; dc date;
begin
  perform womenbusiness._exiger(array['admin']);
  if womenbusiness._txt(d, 'nom', 200) = '' then perform womenbusiness._erreur('Indiquez le nom de la structure ou de l''enseigne.'); end if;
  begin dc := nullif(womenbusiness._txt(d, 'dateContact', 10), '')::date; exception when others then dc := null; end;
  aid := nullif(womenbusiness._txt(d, 'id', 40), '');
  if aid is not null and not exists (select 1 from womenbusiness.annuaire_partenaires where id = aid) then perform womenbusiness._erreur('Fiche introuvable (elle a peut-être été supprimée).'); end if;
  if aid is null then aid := 'f' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS'); end if;
  insert into womenbusiness.annuaire_partenaires as x (id, nom, categorie, contact, fonction, telephone, email, adresse, soutien, statut, date_contact, suite, observations)
  values (aid, womenbusiness._txt(d, 'nom', 200), womenbusiness._txt(d, 'categorie', 80), womenbusiness._txt(d, 'contact', 160), womenbusiness._txt(d, 'fonction', 200),
    womenbusiness._txt(d, 'telephone', 300), womenbusiness._txt(d, 'email', 600), womenbusiness._txt(d, 'adresse', 400), womenbusiness._txt(d, 'soutien', 1000),
    coalesce(nullif(womenbusiness._txt(d, 'statut', 60), ''), 'Nouveau – à solliciter'), dc, womenbusiness._txt(d, 'suite', 1000), womenbusiness._txt(d, 'observations', 2000))
  on conflict (id) do update set nom = excluded.nom, categorie = excluded.categorie, contact = excluded.contact, fonction = excluded.fonction,
    telephone = excluded.telephone, email = excluded.email, adresse = excluded.adresse, soutien = excluded.soutien, statut = excluded.statut,
    date_contact = excluded.date_contact, suite = excluded.suite, observations = excluded.observations, maj_le = now()
  returning * into a;
  return jsonb_build_object('ok', true, 'fiche', womenbusiness._fiche_annuaire(a));
end $$;

create or replace function womenbusiness.supprimer_fiche_annuaire(aid text) returns jsonb
language plpgsql security definer set search_path = womenbusiness, public as $$
begin
  perform womenbusiness._exiger(array['admin']);
  delete from womenbusiness.annuaire_partenaires where id = aid;
  return '{"ok":true}'::jsonb;
end $$;

-- ---------- Droits d'exécution ----------
-- Fonctions internes (nom commençant par _), notification HelloAsso et création de comptes : pas appelables depuis le site
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'womenbusiness' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if left(f.proname, 1) <> '_' and f.proname not in ('helloasso', 'gestion_compte') then
      execute format('grant execute on function %s to anon, authenticated', f.sig);
    end if;
    execute format('grant execute on function %s to service_role', f.sig);
  end loop;
end $$;

-- Les événements de l'association (copie de js/events.js ; le bureau la tient à jour en ouvrant Mon espace)
insert into womenbusiness.evenements (id, titre, debut, fin, billetterie, tarif_adherente, gratuit) values
  ('vision-board', 'Je me choisis', '2027-01-16T14:00', '2027-01-16T18:00', '', 15, false),
  ('brain-apero', 'Ti kozé business', '2027-03-25T18:30', '2027-03-25T20:00', '', 25, false),
  ('mompreneur', 'Mumpreneur', '2027-05-22T09:30', '2027-05-22T16:00', '', 40, false),
  ('conference', 'La Conférence Women Business', '2027-06-26T18:30', '2027-06-26T22:00', '', 30, false),
  ('ia', 'L''IA et l''entrepreneuriat', '2027-09-18T09:00', '2027-09-18T13:00', '', 15, false),
  ('octobre-rose', 'Octobre Rose', '2027-10-01T00:00', '2027-10-31T23:59', '', null, true),
  ('handicap', 'Entreprendre en situation de handicap', '2027-11-20T09:00', '2027-11-20T13:00', '', null, true),
  ('gala', 'Women Business Awards', '2027-12-01T19:00', '2027-12-31T23:00', '', 75, false),
  ('conference-2026', 'Conférence Women Business', '2026-10-17T18:30', '2026-10-17T22:30', '', null, true)
on conflict (id) do nothing;

-- Vérification : doit afficher {"ok": true, "mode": "supabase"}
select womenbusiness.sante();
