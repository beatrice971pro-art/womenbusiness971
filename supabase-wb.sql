-- ============================================================
-- Women Business — base de données du site (comptes, adhésions, formulaires)
-- À coller dans Supabase (projet « sites-clients ») > SQL Editor > New query > Run.
-- Peut être relancé sans risque (après une mise à jour) : rien n'est effacé.
--
-- Tout est rangé dans l'espace (schéma) « wb », séparé des autres sites
-- hébergés dans le même projet (ex. Restaurant L'Express dans « lexpress »).
-- Ensuite : Project Settings > Data API > Exposed schemas > ajouter « wb ».
-- ============================================================

create schema if not exists wb;
grant usage on schema wb to anon, authenticated, service_role;
alter default privileges in schema wb grant all on tables    to service_role;
alter default privileges in schema wb grant all on sequences to service_role;
set search_path = wb, public;

-- ---------- Le bureau : qui peut ouvrir l'espace bureau (espace-bureau.html) ----------
create table if not exists wb.profils (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nom text not null default '',
  role text not null default 'admin' check (role in ('admin'))
);
alter table wb.profils enable row level security;

create or replace function wb.est_admin() returns boolean
  language sql stable security definer set search_path = wb, public
  as $$ select exists (select 1 from wb.profils where user_id = auth.uid()) $$;

drop policy if exists "profil lecture" on wb.profils;
create policy "profil lecture" on wb.profils for select to authenticated using (user_id = auth.uid() or wb.est_admin());

-- ---------- Les membres (une ligne par compte créé sur le site) ----------
create table if not exists wb.membres (
  user_id uuid primary key references auth.users(id) on delete cascade,
  prenom text not null default '',
  nom text not null default '',
  email text not null default '',
  telephone text not null default '',
  entreprise text not null default '',
  adhesion text not null default 'non' check (adhesion in ('non','demande','active')),
  formule text not null default '',
  note text not null default '',          -- remarque du bureau (jamais montrée au membre)
  cree_le timestamptz not null default now()
);
alter table wb.membres enable row level security;

drop policy if exists "membre lecture" on wb.membres;
drop policy if exists "membre creation" on wb.membres;
drop policy if exists "membre modif" on wb.membres;
drop policy if exists "membre suppression" on wb.membres;
create policy "membre lecture" on wb.membres for select to authenticated using (user_id = auth.uid() or wb.est_admin());
create policy "membre creation" on wb.membres for insert to authenticated
  with check ((user_id = auth.uid() and adhesion = 'non' and note = '') or wb.est_admin());
create policy "membre modif" on wb.membres for update to authenticated
  using (user_id = auth.uid() or wb.est_admin()) with check (user_id = auth.uid() or wb.est_admin());
create policy "membre suppression" on wb.membres for delete to authenticated using (user_id = auth.uid() or wb.est_admin());

-- Un membre ne peut changer que ses coordonnées : l'état d'adhésion, la formule
-- et la note sont réservés au bureau (vérifié ici, quoi que l'on envoie).
create or replace function wb.proteger_membre() returns trigger
  language plpgsql set search_path = wb, public as $$
begin
  if auth.uid() is not null and not wb.est_admin()
     and coalesce(current_setting('wb.systeme', true), '') <> '1' then
    new.adhesion := old.adhesion; new.formule := old.formule; new.note := old.note;
    new.user_id := old.user_id; new.cree_le := old.cree_le;
  end if;
  return new;
end $$;
drop trigger if exists proteger_membre on wb.membres;
create trigger proteger_membre before update on wb.membres for each row execute function wb.proteger_membre();

-- Quand une personne crée son compte depuis le site Women Business, sa fiche membre
-- est créée automatiquement (même si la confirmation par e-mail est activée).
-- Les comptes créés par un autre site du projet (ex. le restaurant) sont ignorés.
create or replace function wb.nouveau_compte() returns trigger
  language plpgsql security definer set search_path = wb, public as $$
begin
  if coalesce(new.raw_user_meta_data->>'site', '') = 'wb' then
    insert into wb.membres (user_id, prenom, nom, email, telephone, entreprise)
    values (new.id,
            left(coalesce(new.raw_user_meta_data->>'prenom', ''), 80),
            left(coalesce(new.raw_user_meta_data->>'nom', ''), 80),
            coalesce(new.email, ''),
            left(coalesce(new.raw_user_meta_data->>'telephone', ''), 30),
            left(coalesce(new.raw_user_meta_data->>'entreprise', ''), 120))
    on conflict (user_id) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists wb_nouveau_compte on auth.users;
create trigger wb_nouveau_compte after insert on auth.users for each row execute function wb.nouveau_compte();

-- ---------- Les demandes envoyées par les formulaires du site ----------
--   adhesion, inscription (à un événement), contact, partenariat, candidature (Awards), newsletter
create table if not exists wb.demandes (
  id bigint generated always as identity primary key,
  type text not null check (type in ('adhesion','inscription','contact','partenariat','candidature','newsletter')),
  user_id uuid references auth.users(id) on delete set null default auth.uid(),
  email text not null default '',
  nom text not null default '',
  evenement text not null default '',
  donnees jsonb not null default '{}'::jsonb,
  statut text not null default 'nouveau' check (statut in ('nouveau','traite')),
  cree_le timestamptz not null default now(),
  check (length(donnees::text) < 20000)
);
alter table wb.demandes enable row level security;

drop policy if exists "demande envoi" on wb.demandes;
drop policy if exists "demande lecture" on wb.demandes;
drop policy if exists "demande bureau modif" on wb.demandes;
drop policy if exists "demande suppression" on wb.demandes;
-- tout le monde peut envoyer un formulaire (avec ou sans compte), sans pouvoir relire ceux des autres
create policy "demande envoi" on wb.demandes for insert to anon, authenticated
  with check (statut = 'nouveau' and (user_id is null or user_id = auth.uid()));
create policy "demande lecture" on wb.demandes for select to authenticated using (user_id = auth.uid() or wb.est_admin());
create policy "demande bureau modif" on wb.demandes for update to authenticated using (wb.est_admin()) with check (wb.est_admin());
create policy "demande suppression" on wb.demandes for delete to authenticated using (user_id = auth.uid() or wb.est_admin());

-- Une demande d'adhésion envoyée par un membre connecté passe sa fiche « en cours »
create or replace function wb.suivre_adhesion() returns trigger
  language plpgsql security definer set search_path = wb, public as $$
begin
  if new.type = 'adhesion' and new.user_id is not null then
    perform set_config('wb.systeme', '1', true);
    update wb.membres set adhesion = 'demande', formule = left(coalesce(new.donnees->>'formule', formule), 60)
     where user_id = new.user_id and adhesion = 'non';
    perform set_config('wb.systeme', '', true);
  end if;
  return new;
end $$;
drop trigger if exists suivre_adhesion on wb.demandes;
create trigger suivre_adhesion after insert on wb.demandes for each row execute function wb.suivre_adhesion();

-- ---------- Suppression de compte par le membre lui-même ----------
-- Efface sa fiche et ses demandes. L'identifiant de connexion est aussi effacé,
-- sauf s'il sert à un autre site du projet (ex. l'outil du restaurant).
create or replace function wb.supprimer_mon_compte() returns void
  language plpgsql security definer set search_path = wb, public as $$
declare
  uid uuid := auth.uid();
  ailleurs boolean := false;
begin
  if uid is null then raise exception 'non connecté'; end if;
  delete from wb.demandes where user_id = uid;
  delete from wb.membres where user_id = uid;
  if exists (select 1 from wb.profils where user_id = uid) then return; end if;   -- un membre du bureau garde son accès
  if to_regclass('lexpress.profils') is not null then
    execute 'select exists (select 1 from lexpress.profils where user_id = $1)' into ailleurs using uid;
  end if;
  if not ailleurs then
    begin
      delete from auth.users where id = uid;
    exception when others then null;   -- l'identifiant reste, mais plus aucune donnée Women Business
    end;
  end if;
end $$;

-- ---------- Droits d'accès (les règles ci-dessus filtrent ensuite ligne par ligne) ----------
revoke all on all tables in schema wb from anon, authenticated;
grant select on wb.profils to authenticated;
grant select, insert, update, delete on wb.membres to authenticated;
grant insert on wb.demandes to anon;
grant select, insert, update, delete on wb.demandes to authenticated;
grant all on all tables in schema wb to service_role;
grant usage, select on all sequences in schema wb to anon, authenticated, service_role;
revoke execute on all functions in schema wb from public, anon;
grant execute on function wb.est_admin() to authenticated;
grant execute on function wb.supprimer_mon_compte() to authenticated;
grant execute on all functions in schema wb to service_role;

-- ============================================================
-- À FAIRE UNE SEULE FOIS, APRÈS AVOIR CRÉÉ LE COMPTE DU BUREAU
-- (Authentication > Users > Add user, ou via « Mon compte » sur le site) :
-- remplacez l'e-mail ci-dessous, puis sélectionnez ces lignes et cliquez Run.
-- ============================================================
-- insert into wb.profils (user_id, nom)
--   select id, 'Bureau' from auth.users where email = 'womenbusiness971@gmail.com'
-- on conflict (user_id) do nothing;
