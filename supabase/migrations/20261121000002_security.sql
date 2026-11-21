-- Kompass – Rechtekonzept (Row Level Security), Trigger, Protokollierung

-- ---------------------------------------------------------------------------
-- Hilfsfunktionen (Schema "private" ist nicht über die API erreichbar)
-- ---------------------------------------------------------------------------

create or replace function private.my_org()
returns uuid language sql stable security definer set search_path = '' as $$
  select org_id from public.profiles where id = (select auth.uid())
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select is_admin and is_active from public.profiles where id = (select auth.uid())), false)
$$;

-- Alle direkt und indirekt zugeordneten Personen (ohne die Person selbst)
create or replace function private.my_downline()
returns setof uuid language sql stable security definer set search_path = '' as $$
  with recursive d as (
    select p.id from public.profiles p where p.manager_id = (select auth.uid())
    union
    select p.id from public.profiles p join d on p.manager_id = d.id
  )
  select id from d
$$;

-- Personen, deren Geschäftsdaten ich lesen darf: ich selbst, meine Downline,
-- als Admin zusätzlich alle Personen meiner Organisation.
create or replace function private.visible_user_ids()
returns setof uuid language sql stable security definer set search_path = '' as $$
  select (select auth.uid())
  union
  select private.my_downline()
  union
  select p.id from public.profiles p
  where private.is_admin() and p.org_id = private.my_org()
$$;

create or replace function private.my_manager()
returns uuid language sql stable security definer set search_path = '' as $$
  select manager_id from public.profiles where id = (select auth.uid())
$$;

grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;

-- ---------------------------------------------------------------------------
-- Trigger: updated_at, Schutz der Profile, Zyklen in der Hierarchie
-- ---------------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['career_levels', 'profiles', 'vision_goals', 'career_plans',
                           'month_plans', 'week_plans', 'checkins', 'deals', 'tasks'] loop
    execute format('create trigger touch_updated_at before update on public.%I
                    for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;

-- Niemand kann sich selbst befördern, umhängen oder zum Admin machen.
create or replace function private.guard_profile_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  -- Service-Rolle / Migrationen (kein angemeldeter Nutzer) dürfen alles
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.id is distinct from old.id or new.org_id is distinct from old.org_id then
    raise exception 'Profil-ID und Organisation sind nicht änderbar';
  end if;
  if private.is_admin() then
    if old.id = (select auth.uid()) and new.is_admin is distinct from old.is_admin then
      raise exception 'Die eigene Admin-Berechtigung kann nicht selbst entzogen werden';
    end if;
    return new;
  end if;
  if new.career_level_id is distinct from old.career_level_id
     or new.manager_id is distinct from old.manager_id
     or new.is_admin is distinct from old.is_admin
     or new.is_active is distinct from old.is_active
     or new.start_date is distinct from old.start_date
     or new.level_since is distinct from old.level_since
     or new.email is distinct from old.email then
    raise exception 'Diese Profilfelder dürfen nur Administratoren ändern';
  end if;
  return new;
end $$;

create trigger guard_profile_update before update on public.profiles
for each row execute function private.guard_profile_update();

create or replace function private.prevent_hierarchy_cycle()
returns trigger language plpgsql security definer set search_path = '' as $$
declare cur uuid := new.manager_id; steps int := 0;
begin
  while cur is not null loop
    if cur = new.id then
      raise exception 'Zirkuläre Zuordnung: eine Person kann nicht ihrer eigenen Downline unterstellt werden';
    end if;
    select manager_id into cur from public.profiles where id = cur;
    steps := steps + 1;
    if steps > 50 then raise exception 'Hierarchie zu tief'; end if;
  end loop;
  if new.manager_id is not null and not exists (
    select 1 from public.profiles m where m.id = new.manager_id and m.org_id = new.org_id) then
    raise exception 'Führungskraft muss zur selben Organisation gehören';
  end if;
  return new;
end $$;

create trigger prevent_hierarchy_cycle before insert or update of manager_id on public.profiles
for each row execute function private.prevent_hierarchy_cycle();

-- ---------------------------------------------------------------------------
-- Trigger: Vorgänge -> Status, automatische Aufgaben
-- ---------------------------------------------------------------------------

-- Eine Abrechnungsposition setzt den Vorgang auf "abgerechnet" (Storno auf "storniert",
-- wenn das abgerechnete Volumen in Summe nicht mehr positiv ist).
create or replace function private.settlement_updates_deal()
returns trigger language plpgsql set search_path = '' as $$
declare total numeric;
begin
  select coalesce(sum(volume), 0) into total from public.settlements where deal_id = new.deal_id;
  update public.deals
     set status = case when total > 0 then 'abgerechnet'::public.deal_status
                       else 'storniert'::public.deal_status end,
         submitted_at = coalesce(submitted_at, new.settled_at),
         submitted_volume = coalesce(submitted_volume, planned_volume)
   where id = new.deal_id and status in ('geplant', 'eingereicht', 'abgerechnet', 'storniert');
  return new;
end $$;

create trigger settlement_updates_deal after insert on public.settlements
for each row execute function private.settlement_updates_deal();

-- Eingereicht -> Aufgabe "Abrechnung prüfen"; abgerechnet -> Aufgabe erledigt.
create or replace function private.deal_auto_tasks()
returns trigger language plpgsql set search_path = '' as $$
declare tt record;
begin
  if new.status = 'eingereicht' and (tg_op = 'INSERT' or old.status is distinct from new.status) then
    select t.id, t.default_due_days into tt
      from public.task_types t join public.profiles p on p.org_id = t.org_id
     where p.id = new.user_id and t.key = 'abrechnung_pruefen';
    insert into public.tasks (user_id, deal_id, task_type_id, title, due_date, priority, source)
    values (new.user_id, new.id, tt.id,
            'Abrechnung prüfen: ' || coalesce(new.product_name, 'Vorgang') || ' (' || new.customer_ref || ')',
            coalesce(new.submitted_at, current_date) + coalesce(tt.default_due_days, 42),
            'mittel', 'auto');
  elsif tg_op = 'UPDATE' and new.status in ('abgerechnet', 'storniert', 'verloren')
        and old.status is distinct from new.status then
    update public.tasks set status = 'erledigt', done_at = now()
     where deal_id = new.id and source = 'auto' and status <> 'erledigt';
  end if;
  return new;
end $$;

create trigger deal_auto_tasks after insert or update of status on public.deals
for each row execute function private.deal_auto_tasks();

create or replace function private.task_done_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status = 'erledigt' and (tg_op = 'INSERT' or old.status <> 'erledigt') then
    new.done_at := coalesce(new.done_at, now());
  elsif new.status <> 'erledigt' then
    new.done_at := null;
  end if;
  return new;
end $$;

create trigger task_done_at before insert or update of status on public.tasks
for each row execute function private.task_done_at();

-- ---------------------------------------------------------------------------
-- Änderungsprotokoll
-- ---------------------------------------------------------------------------

create or replace function private.audit()
returns trigger language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if tg_op = 'UPDATE' and (o - 'updated_at') = (n - 'updated_at') then
    return new;
  end if;
  insert into public.audit_log (table_name, row_id, action, actor_id, owner_id, old_data, new_data)
  values (tg_table_name, coalesce(n ->> 'id', o ->> 'id', n ->> 'user_id', o ->> 'user_id'),
          lower(tg_op), (select auth.uid()),
          nullif(coalesce(n ->> 'user_id', o ->> 'user_id'), '')::uuid, o, n);
  return coalesce(new, old);
end $$;

do $$
declare t text;
begin
  foreach t in array array['career_levels', 'activity_types', 'product_categories', 'task_types',
                           'profiles', 'deals', 'settlements'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
                    for each row execute function private.audit()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.organizations enable row level security;
alter table public.career_levels enable row level security;
alter table public.activity_types enable row level security;
alter table public.product_categories enable row level security;
alter table public.task_types enable row level security;
alter table public.profiles enable row level security;
alter table public.vision_goals enable row level security;
alter table public.career_plans enable row level security;
alter table public.career_milestones enable row level security;
alter table public.month_plans enable row level security;
alter table public.week_plans enable row level security;
alter table public.activity_entries enable row level security;
alter table public.checkins enable row level security;
alter table public.deals enable row level security;
alter table public.settlements enable row level security;
alter table public.tasks enable row level security;
alter table public.audit_log enable row level security;

-- Organisation: eigene lesen, Admin darf ändern
create policy org_select on public.organizations for select to authenticated
  using (id = (select private.my_org()));
create policy org_update on public.organizations for update to authenticated
  using (id = (select private.my_org()) and (select private.is_admin()))
  with check (id = (select private.my_org()) and (select private.is_admin()));

-- Stammdaten: alle der Organisation lesen, nur Admin schreibt
do $$
declare t text;
begin
  foreach t in array array['career_levels', 'activity_types', 'product_categories', 'task_types'] loop
    execute format('create policy config_select on public.%I for select to authenticated
                    using (org_id = (select private.my_org()))', t);
    execute format('create policy config_insert on public.%I for insert to authenticated
                    with check (org_id = (select private.my_org()) and (select private.is_admin()))', t);
    execute format('create policy config_update on public.%I for update to authenticated
                    using (org_id = (select private.my_org()) and (select private.is_admin()))
                    with check (org_id = (select private.my_org()) and (select private.is_admin()))', t);
    execute format('create policy config_delete on public.%I for delete to authenticated
                    using (org_id = (select private.my_org()) and (select private.is_admin()))', t);
  end loop;
end $$;

-- Profile: ich, meine Downline, meine direkte Führungskraft; Admin alle der Organisation
create policy profiles_select on public.profiles for select to authenticated
  using (
    id in (select private.visible_user_ids())
    or id = (select private.my_manager())
  );
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid()) or ((select private.is_admin()) and org_id = (select private.my_org())))
  with check (id = (select auth.uid()) or ((select private.is_admin()) and org_id = (select private.my_org())));
-- Anlegen/Löschen von Profilen läuft ausschließlich serverseitig über die Service-Rolle.

-- Geschäftsdaten: lesen = ich + Downline + Admin; schreiben = nur ich selbst
do $$
declare t text;
begin
  foreach t in array array['career_plans', 'career_milestones', 'month_plans', 'week_plans',
                           'activity_entries', 'deals', 'settlements', 'tasks'] loop
    execute format('create policy team_select on public.%I for select to authenticated
                    using (user_id in (select private.visible_user_ids()))', t);
    execute format('create policy own_insert on public.%I for insert to authenticated
                    with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_update on public.%I for update to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_delete on public.%I for delete to authenticated
                    using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Vision und Reflexion: privat. Die Downline-Führungskraft sieht nur ausdrücklich Geteiltes.
-- Administratoren haben hier bewusst KEINEN Sonderzugriff.
do $$
declare t text;
begin
  foreach t in array array['vision_goals', 'checkins'] loop
    execute format('create policy private_select on public.%I for select to authenticated
                    using (user_id = (select auth.uid())
                           or (shared_with_upline and user_id in (select private.my_downline())))', t);
    execute format('create policy own_insert on public.%I for insert to authenticated
                    with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_update on public.%I for update to authenticated
                    using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
    execute format('create policy own_delete on public.%I for delete to authenticated
                    using (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Protokoll: nur lesen. Eigene/Downline-Datensätze sowie Admin alles der Organisation.
create policy audit_select on public.audit_log for select to authenticated
  using (
    owner_id in (select private.visible_user_ids())
    or (owner_id is null and (select private.is_admin()))
  );

-- ---------------------------------------------------------------------------
-- Rechte: keine anonymen Zugriffe; angemeldete Nutzer nur über RLS
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon;
revoke all on all functions in schema public from anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke insert, update, delete on public.audit_log from authenticated;
revoke insert, delete on public.profiles from authenticated;
revoke insert, delete on public.organizations from authenticated;
grant all on all tables in schema public to service_role;
alter default privileges in schema public revoke all on tables from anon;
