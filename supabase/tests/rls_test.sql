-- Kompass – Tests des Rechtekonzepts (Row Level Security)
-- Ausführen gegen die lokale Datenbank mit Demo-Daten:
--   psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Jeder Block meldet sich als eine Person an und prüft, was sie sehen und ändern darf.
-- Alles läuft in einer Transaktion und wird am Ende zurückgerollt.

begin;

create or replace function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end $$;

create or replace function pg_temp.expect(ok boolean, what text) returns void language plpgsql as $$
begin
  if ok is not true then raise exception 'FEHLGESCHLAGEN: %', what; end if;
  raise notice 'ok: %', what;
end $$;

-- Hilfswerte (als Superuser ermittelt)
create temp table ids on commit drop as
  select (select id from public.profiles where email = 'leitung@kompass.example') as kat,
         (select id from public.profiles where email = 'teamleiter@kompass.example') as jonas,
         (select id from public.profiles where email = 'beraterin@kompass.example') as lena,
         (select id from public.profiles where email = 'sophie@kompass.example') as sophie,
         (select id from public.profiles where email = 'trainee@kompass.example') as ben,
         (select id from public.profiles where email = 'tim@kompass.example') as tim,
         (select id from public.profiles where email = 'profi@kompass.example') as nina;
grant select on ids to authenticated, anon;

-- ------------------------------------------------------------------ Trainee
set local role authenticated;
select pg_temp.login((select ben from ids));
select pg_temp.expect((select count(distinct user_id) from public.deals) = 1, 'Trainee sieht nur eigene Vorgänge');
select pg_temp.expect((select count(*) from public.profiles) = 2, 'Trainee sieht nur sich und die direkte Führungskraft');
select pg_temp.expect((select count(*) from public.vision_goals where user_id <> (select ben from ids)) = 0, 'Trainee sieht keine fremden Ziele');
select pg_temp.expect((select count(*) from public.audit_log where owner_id <> (select ben from ids)) = 0, 'Trainee sieht kein fremdes Protokoll');

-- --------------------------------------------------------------- Beraterin
select pg_temp.login((select lena from ids));
select pg_temp.expect(
  (select array_agg(distinct user_id order by user_id) from public.deals)
    = (select array_agg(x order by x) from unnest(array[(select lena from ids), (select sophie from ids), (select ben from ids)]) x),
  'Seniorberaterin sieht Vorgänge von sich und ihrer Downline – nicht mehr');
select pg_temp.expect((select count(*) from public.deals where user_id = (select jonas from ids)) = 0, 'Keine Sicht nach oben (Führungskraft)');
select pg_temp.expect((select count(*) from public.settlements where user_id = (select tim from ids)) = 0, 'Keine Sicht zur Seite (anderes Team)');

-- Lesen ja, bearbeiten nein
with changed as (update public.deals set note = 'manipuliert' where user_id = (select sophie from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Führungskraft kann Vorgänge der Downline nicht ändern');
with changed as (delete from public.tasks where user_id = (select ben from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Führungskraft kann Aufgaben der Downline nicht löschen');
with changed as (update public.month_plans set target_volume = 1 where user_id = (select sophie from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Führungskraft kann Pläne der Downline nicht ändern');

do $$ begin
  insert into public.deals (user_id, customer_ref, planned_month, planned_volume)
  values ((select sophie from ids), 'X', date_trunc('month', current_date), 1);
  raise exception 'FEHLGESCHLAGEN: Vorgang im Namen einer anderen Person angelegt';
exception when insufficient_privilege then raise notice 'ok: Kein Anlegen im Namen anderer';
end $$;

-- Niemand befördert sich selbst oder macht sich zum Admin
do $$ begin
  update public.profiles set is_admin = true where id = (select lena from ids);
  raise exception 'FEHLGESCHLAGEN: Selbst zum Admin gemacht';
exception when raise_exception then
  if sqlerrm like 'FEHLGESCHLAGEN%' then raise; end if;
  raise notice 'ok: Kein Selbst-Admin';
end $$;
do $$ begin
  update public.profiles set career_level_id = (select id from public.career_levels where key = 'general_manager') where id = (select lena from ids);
  raise exception 'FEHLGESCHLAGEN: Selbst befördert';
exception when raise_exception then
  if sqlerrm like 'FEHLGESCHLAGEN%' then raise; end if;
  raise notice 'ok: Keine Selbst-Beförderung';
end $$;
with changed as (update public.profiles set full_name = 'Lena H.' where id = (select lena from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 1, 'Eigener Name ist änderbar');

-- Stammdaten: lesen ja, schreiben nein
with changed as (update public.career_levels set provision_rate = 99 returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Nicht-Admin kann Karrierestufen nicht ändern');
do $$ begin
  insert into public.audit_log (table_name, row_id, action) values ('x', 'x', 'x');
  raise exception 'FEHLGESCHLAGEN: Protokoll beschrieben';
exception when insufficient_privilege then raise notice 'ok: Protokoll ist nicht beschreibbar';
end $$;

-- ------------------------------------------------- Vision bleibt privat
select pg_temp.login((select jonas from ids));
select pg_temp.expect((select count(*) from public.vision_goals where user_id = (select lena from ids)) = 2, 'Teamleiter sieht genau die zwei geteilten Ziele von Lena');
select pg_temp.expect((select count(*) from public.vision_goals where user_id = (select lena from ids) and not shared_with_upline) = 0, 'Private Ziele bleiben unsichtbar');
with changed as (update public.vision_goals set title = 'x' where user_id = (select lena from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Geteilte Ziele sind nicht fremd-änderbar');

-- ----------------------------------------------------------------- Admin
select pg_temp.login((select kat from ids));
select pg_temp.expect((select count(*) from public.profiles) = 12, 'Admin sieht alle Personen der Organisation');
select pg_temp.expect((select count(*) from public.vision_goals where user_id = (select nina from ids)) = 0, 'Auch Admins sehen keine privaten Ziele');
with changed as (update public.career_levels set notes = notes where key = 'trainee' returning 1)
select pg_temp.expect((select count(*) from changed) = 1, 'Admin kann Karrierestufen ändern');
with changed as (update public.deals set note = 'x' where user_id = (select lena from ids) returning 1)
select pg_temp.expect((select count(*) from changed) = 0, 'Auch Admins ändern keine fremden Vorgänge');
do $$ begin
  update public.profiles set manager_id = (select ben from ids) where id = (select kat from ids);
  raise exception 'FEHLGESCHLAGEN: Zirkuläre Hierarchie angelegt';
exception when raise_exception then
  if sqlerrm like 'FEHLGESCHLAGEN%' then raise; end if;
  raise notice 'ok: Zirkuläre Zuordnung wird verhindert';
end $$;

-- ---------------------------------------------------------- Nicht angemeldet
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$ begin
  perform count(*) from public.profiles;
  raise exception 'FEHLGESCHLAGEN: Anonymer Zugriff auf Profile';
exception when insufficient_privilege then raise notice 'ok: Ohne Anmeldung kein Zugriff';
end $$;

reset role;
rollback;
\echo 'ALLE RLS-TESTS BESTANDEN'
