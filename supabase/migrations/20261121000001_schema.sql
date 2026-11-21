-- Kompass – Grundschema
-- Leitlinien:
--  * Jede Tabelle hat Row Level Security. Zugriff = eigene Daten + eigene Downline (lesend) + Admin (lesend).
--  * Schreiben darf grundsätzlich nur die Person selbst. Führungskräfte lesen, bearbeiten aber nicht.
--  * Persönliche Vision und Reflexionen sind privat, bis die Person sie ausdrücklich teilt.
--  * Geschäftsregeln (Karrierestufen, Produktarten, Gesprächsarten …) liegen in Tabellen, nicht im Code.

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Stammdaten
-- ---------------------------------------------------------------------------

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  -- Standard-Annahmen für die Rückwärtsrechnung (je Person überschreibbar)
  default_funnel jsonb not null default '{"avg_volume": 25000, "rates": {}}'::jsonb,
  created_at timestamptz not null default now()
);

create type public.career_track as enum ('qualifikation', 'berater', 'fuehrung', 'profi');
create type public.period_type as enum ('none', 'since_start', 'rolling_6m');

create table public.career_levels (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  key text not null,
  name text not null,
  track public.career_track not null,
  sort_order int not null,
  predecessor_id uuid references public.career_levels on delete set null,
  provision_rate numeric(5, 2) not null,          -- Provisionssatz in Promille
  req_team_volume numeric(14, 0),                 -- Netto-Teamvolumen
  req_own_volume numeric(14, 0),                  -- (Mindest-)Netto-Eigenvolumen
  period public.period_type not null default 'rolling_6m',
  quality_max_pct numeric(4, 1),                  -- Beförderungsquote Qualität (max.)
  area_caps int[],                                -- z. B. {40,70} oder {40,70,90}
  profi_cap_pct int,                              -- max. Anteil aus Profiberater-Linien
  retention_pct numeric(4, 1) not null default 10, -- Provisionshaftungseinbehalt
  qualification text,
  notes text,
  can_lead boolean not null default true,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, key)
);

create table public.activity_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  key text not null,
  name text not null,
  category text not null default 'kunde' check (category in ('kunde', 'recruiting')),
  funnel_step int,          -- Position im Kundentrichter (1 = erster Schritt), null = außerhalb
  sort_order int not null default 0,
  is_active boolean not null default true,
  unique (org_id, key)
);

create table public.product_categories (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  name text not null,
  group_name text not null,
  sort_order int not null default 0,
  is_active boolean not null default true,
  unique (org_id, name)
);

create table public.task_types (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organizations on delete cascade,
  key text not null,
  name text not null,
  default_due_days int not null default 7,
  sort_order int not null default 0,
  is_active boolean not null default true,
  unique (org_id, key)
);

-- ---------------------------------------------------------------------------
-- Personen und Hierarchie
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  org_id uuid not null references public.organizations,
  full_name text not null,
  email text not null,
  career_level_id uuid references public.career_levels,
  manager_id uuid references public.profiles (id) on delete set null,
  start_date date not null default current_date,   -- Tätigkeitsbeginn
  level_since date not null default current_date,  -- Beginn des aktuellen Bewertungszeitraums
  is_admin boolean not null default false,
  is_active boolean not null default true,
  funnel jsonb not null default '{}'::jsonb,       -- persönliche Quoten, überschreibt Org-Standard
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_manager_idx on public.profiles (manager_id);
create index profiles_org_idx on public.profiles (org_id);

-- ---------------------------------------------------------------------------
-- Persönliche Vision
-- ---------------------------------------------------------------------------

create table public.vision_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  title text not null,
  description text,
  meaning text,                         -- persönliche Bedeutung ("Mein Warum")
  category text not null default 'freiheit',
  target_date date,
  target_amount numeric(14, 2),
  priority int not null default 2 check (priority between 1 and 3),
  status text not null default 'aktiv' check (status in ('aktiv', 'erreicht', 'pausiert')),
  progress_pct int not null default 0 check (progress_pct between 0 and 100),
  image_url text,
  is_north_star boolean not null default false,
  shared_with_upline boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index vision_goals_user_idx on public.vision_goals (user_id);
create unique index vision_goals_one_north_star on public.vision_goals (user_id) where is_north_star;

-- ---------------------------------------------------------------------------
-- Karriereplanung
-- ---------------------------------------------------------------------------

create table public.career_plans (
  user_id uuid primary key references public.profiles on delete cascade,
  target_level_id uuid references public.career_levels,
  target_date date,
  target_monthly_income numeric(12, 2),
  updated_at timestamptz not null default now()
);

create table public.career_milestones (
  user_id uuid not null references public.profiles on delete cascade,
  level_id uuid not null references public.career_levels on delete cascade,
  planned_date date,
  achieved_date date,
  primary key (user_id, level_id)
);

-- ---------------------------------------------------------------------------
-- Monats- und Wochenplanung
-- ---------------------------------------------------------------------------

create table public.month_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  month date not null check (extract(day from month) = 1),
  target_volume numeric(14, 0) not null default 0,
  targets jsonb not null default '{}'::jsonb,       -- {activity_key: Anzahl}
  status text not null default 'entwurf' check (status in ('entwurf', 'bestaetigt')),
  confirmed_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create table public.week_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  target_volume numeric(14, 0) not null default 0,
  targets jsonb not null default '{}'::jsonb,
  focus text,
  status text not null default 'entwurf' check (status in ('entwurf', 'bestaetigt')),
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table public.activity_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  entry_date date not null,
  activity_type_id uuid not null references public.activity_types on delete cascade,
  count int not null default 0 check (count >= 0),
  unique (user_id, entry_date, activity_type_id)
);
create index activity_entries_user_date_idx on public.activity_entries (user_id, entry_date);

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  kind text not null check (kind in ('start', 'mitte', 'abschluss')),
  answers jsonb not null default '{}'::jsonb,
  shared_with_upline boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start, kind)
);

-- ---------------------------------------------------------------------------
-- Vorgänge (Kunden-/Produktvorgänge) und Abrechnung
-- Drei getrennte Umsatzdimensionen:
--   geplant     -> deals.planned_volume   im Monat deals.planned_month
--   eingereicht -> deals.submitted_volume im Monat von deals.submitted_at
--   abgerechnet -> settlements.volume     im Monat von settlements.settled_at
-- ---------------------------------------------------------------------------

create type public.deal_status as enum ('geplant', 'eingereicht', 'abgerechnet', 'storniert', 'verloren');

create table public.deals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  customer_ref text not null,                     -- Kundenkürzel/-referenz, kein Klarname nötig
  product_category_id uuid references public.product_categories,
  product_name text,
  partner_company text,
  meeting_type_id uuid references public.activity_types,
  appointment_date date,
  status public.deal_status not null default 'geplant',
  planned_volume numeric(14, 0) not null default 0,
  planned_month date not null,
  submitted_volume numeric(14, 0),
  submitted_at date,
  expected_commission numeric(12, 2),
  is_own_contract boolean not null default false,  -- Eigengeschäft
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  check (status = 'geplant' or status = 'verloren' or submitted_at is not null)
);
create index deals_user_status_idx on public.deals (user_id, status);
create index deals_user_submitted_idx on public.deals (user_id, submitted_at);

create table public.settlements (
  id uuid primary key default gen_random_uuid(),
  deal_id uuid not null,
  user_id uuid not null references public.profiles on delete cascade,
  settled_at date not null,                       -- Abrechnungsdatum
  statement_label text,                           -- z. B. "Zweitabrechnung 10/2026"
  kind text not null default 'abschluss' check (kind in ('abschluss', 'storno', 'korrektur')),
  volume numeric(14, 0) not null,                 -- Netto-Volumen (Storno negativ)
  commission numeric(12, 2) not null default 0,
  note text,
  created_at timestamptz not null default now(),
  foreign key (deal_id, user_id) references public.deals (id, user_id) on delete cascade
);
create index settlements_user_date_idx on public.settlements (user_id, settled_at);
create index settlements_deal_idx on public.settlements (deal_id);

-- ---------------------------------------------------------------------------
-- Aufgaben
-- ---------------------------------------------------------------------------

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  deal_id uuid,
  task_type_id uuid references public.task_types on delete set null,
  title text not null,
  description text,
  due_date date,
  priority text not null default 'mittel' check (priority in ('hoch', 'mittel', 'niedrig')),
  status text not null default 'offen' check (status in ('offen', 'in_arbeit', 'erledigt')),
  source text not null default 'manuell' check (source in ('manuell', 'auto', 'checkin')),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (deal_id, user_id) references public.deals (id, user_id) on delete cascade
);
create index tasks_user_status_idx on public.tasks (user_id, status, due_date);

-- ---------------------------------------------------------------------------
-- Änderungsprotokoll
-- ---------------------------------------------------------------------------

create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  action text not null,
  actor_id uuid,
  owner_id uuid,          -- Person, der der Datensatz gehört (für Sichtbarkeit)
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_row_idx on public.audit_log (table_name, row_id);
create index audit_log_owner_idx on public.audit_log (owner_id);
